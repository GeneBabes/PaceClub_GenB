-- Run after 04-territory.sql. Preserve the old play zones and web RPCs.
-- The inactive row is a shared lock + ledger key, never a selectable play
-- zone. No coordinates or zone IDs are accepted from the mobile client.
begin;

insert into public.play_zones(id,name,boundary_geojson,is_active,season_key)
values ('8291d677-2de4-45d3-9a94-66fff435caf1','Open map',
        '{"type":"MultiPolygon","coordinates":[]}',false,'Open map')
on conflict(id) do nothing;

alter table public.territory_claims add column if not exists loop_count integer;
alter table public.territory_claims add column if not exists loop_samples jsonb;
create index if not exists pc_territory_replay on public.territory_claims(zone_id,accepted_order) where status='accepted';
create index if not exists pc_territory_owner on public.territories(zone_id,owner_id);

-- Precise open-map holdings are only used for server calculations. Expose
-- generalized boundaries through pc_open_territory, without the route,
-- recording time, starting vertex, activity ID or live location.
alter policy territories_read on public.territories using (
  paceclub_private.active_user() and zone_id <> '8291d677-2de4-45d3-9a94-66fff435caf1'
);

create or replace function paceclub_private.land_shape(g jsonb) returns extensions.geometry
language sql immutable strict set search_path='' as $$
  select extensions.st_setsrid(extensions.st_geomfromgeojson(g::text),4326)
$$;

create index if not exists pc_land_shape_gist on public.territories
  using gist (paceclub_private.land_shape(boundary_geojson));

-- Reconstruct ONE loop from a contiguous range of immutable activity
-- samples. The first and last *edges* can cross between GPS observations.
create or replace function paceclub_private.verified_loop(
  a public.activities, lo integer, hi integer
) returns extensions.geometry language plpgsql stable set search_path='' as $$
declare
  line extensions.geometry; first_edge extensions.geometry; last_edge extensions.geometry;
  cut extensions.geometry; target extensions.geometry; poly extensions.geometry;
  n integer; bad boolean; shifted boolean; xscale float8; starts jsonb; gap float8 := 0;
begin
  starts := coalesce(a.sensor_summary->'segment_starts','[0]'::jsonb);
  if jsonb_typeof(starts)<>'array' or hi-lo<3 then return null; end if;
  if exists(select 1 from jsonb_array_elements_text(starts) s(v)
            where v::int>lo and v::int<=hi) then return null; end if;

  with samples as (
    select sample_number, latitude,longitude,accuracy_m,
      extract(epoch from recorded_at-lag(recorded_at) over w) dt,
      lag(latitude) over w prev_lat,lag(longitude) over w prev_lon
    from public.activity_points where activity_id=a.id and sample_number between lo and hi
    window w as (order by sample_number)
  )
  select count(*), bool_or(accuracy_m is null or accuracy_m>15 or
      (sample_number>lo and (dt not between 0.01 and 20 or
        paceclub_private.haversine(prev_lat,prev_lon,latitude,longitude)>
          dt * case when a.activity_type='walk' then 7 else 12 end))),
    extensions.st_makeline(extensions.st_setsrid(extensions.st_makepoint(longitude,latitude),4326)
                           order by sample_number),
    max(longitude)-min(longitude)>180
  into n,bad,line,shifted from samples;
  if n<>hi-lo+1 or bad then return null; end if;
  if shifted then line := extensions.st_shiftlongitude(line); end if;
  if extensions.st_xmax(line)-extensions.st_xmin(line)>180 then return null; end if;
  first_edge := extensions.st_makeline(extensions.st_pointn(line,1),extensions.st_pointn(line,2));
  last_edge := extensions.st_makeline(extensions.st_pointn(line,n-1),extensions.st_pointn(line,n));
  if extensions.st_isempty(first_edge) or extensions.st_length(first_edge)=0 then return null; end if;
  cut := extensions.st_intersection(first_edge,last_edge);
  if not extensions.st_isempty(cut) and extensions.geometrytype(cut)='POINT' then
    line := extensions.st_setpoint(line,n-1,cut);
  else
    target := extensions.st_endpoint(line);
    xscale := greatest(0.00001,cos(radians(extensions.st_y(target))));
    cut := extensions.st_scale(extensions.st_closestpoint(
      extensions.st_scale(first_edge,xscale,1),extensions.st_scale(target,xscale,1)),1/xscale,1);
    gap := paceclub_private.haversine(extensions.st_y(cut),extensions.st_x(cut),
       extensions.st_y(target),extensions.st_x(target));
    if gap>15 then return null; end if;
    line := extensions.st_addpoint(line,cut);
  end if;
  line := extensions.st_removerepeatedpoints(extensions.st_setpoint(line,0,cut),0.000000001);
  if extensions.st_npoints(line)<4 or not extensions.st_isclosed(line) then return null; end if;
  if gap>0 and 5*gap > extensions.st_length(
    (case when shifted then extensions.st_shiftlongitude(line) else line end)::extensions.geography,false)
    then return null; end if;
  if extensions.st_isring(line) then
    poly := extensions.st_makepolygon(line);
  else
    -- A figure eight can return to a stem recorded before the first
    -- capture. Split at crossings and keep only the face at THIS join.
    -- Never include a separate lobe the user may have deselected.
    select count(*), (array_agg(f.geom))[1] into n,poly
    from extensions.st_dump(extensions.st_polygonize(array[extensions.st_node(line)])) f
    where extensions.st_intersects(f.geom,cut);
    if n<>1 then return null; end if;
  end if;
  if not extensions.st_isvalid(poly) then return null; end if;
  if shifted then poly := extensions.st_wrapx(poly,180,-360); end if;
  if extensions.st_area(poly::extensions.geography)<100 then return null; end if;
  return poly;
end $$;

-- Apply only intersecting areas. The zone row lock serializes every write.
-- Replaying after moderation uses the identical subtraction code.
create or replace function paceclub_private.apply_land(c public.territory_claims, announce boolean)
returns void language plpgsql set search_path='' as $$
declare
  g extensions.geometry := paceclub_private.land_shape(c.boundary_geojson);
  t record; remainder extensions.geometry; area float8;
begin
  for t in
    select id,owner_id,paceclub_private.land_shape(boundary_geojson) shape
    from public.territories where zone_id=c.zone_id
      and extensions.st_intersects(paceclub_private.land_shape(boundary_geojson),g)
  loop
    if extensions.st_touches(t.shape,g) then continue; end if;
    remainder := extensions.st_collectionextract(extensions.st_difference(t.shape,g),3);
    area := extensions.st_area(remainder::extensions.geography);
    if area < 0.005 or extensions.st_isempty(remainder) then
      delete from public.territories where id=t.id;
    else
      update public.territories set boundary_geojson=extensions.st_asgeojson(remainder,15)::jsonb,
        area_m2=area,updated_at=now() where id=t.id;
    end if;
    if announce and t.owner_id<>c.user_id then
      perform paceclub_private.notify(t.owner_id,'territory-overlap:'||c.id,
        'Territory updated','Another loop captured part of your land on the open map.');
    end if;
  end loop;
  insert into public.territories(claim_id,owner_id,zone_id,boundary_geojson,area_m2)
    values(c.id,c.user_id,c.zone_id,c.boundary_geojson,extensions.st_area(g::extensions.geography));
end $$;

create or replace function paceclub_private.replay_zone(p_zone uuid) returns void
language plpgsql security definer set search_path='' as $$
declare c public.territory_claims;
begin
  perform 1 from public.play_zones where id=p_zone for update;
  delete from public.territories where zone_id=p_zone;
  for c in select * from public.territory_claims where zone_id=p_zone and status='accepted'
           order by accepted_order,id loop
    perform paceclub_private.apply_land(c,false);
  end loop;
end $$;

-- One atomic, retry-safe decision per activity, with any number of
-- selected loops. Union before scoring so repeat laps count only once.
create or replace function public.pc_claim_loops(p_activity uuid,p_loops jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  world constant uuid := '8291d677-2de4-45d3-9a94-66fff435caf1';
  a public.activities; c public.territory_claims;
  pair jsonb; lo int; hi int; prior int := -1; work int := 0;
  part extensions.geometry; pieces extensions.geometry[] := '{}'; shape extensions.geometry;
  k int; explanation text; accepted jsonb := '[]'::jsonb;
begin
  if not paceclub_private.owns_activity(p_activity) then raise exception 'Activity unavailable'; end if;
  select * into strict a from public.activities where id=p_activity for update;
  select * into c from public.territory_claims where activity_id=p_activity;
  if found then
    if c.zone_id<>world then raise exception 'This activity already has a play-zone decision.'; end if;
  else
    if a.source<>'gps' or a.activity_type not in ('walk','run') then
      raise exception 'Record a GPS walk or run to claim territory.';
    end if;
    if a.status<>'verified' then
      return jsonb_build_object('status','blocked','note',case when a.status='rejected'
        then 'This activity was rejected.' else 'Retry after this activity is verified.' end);
    end if;
    if not paceclub_private.competitive_ready(auth.uid()) then
      return jsonb_build_object('status','blocked','note',
        'Complete the tutorial and three verified GPS activities across two days. Then retry this claim.');
    end if;
    if p_loops is null or jsonb_typeof(p_loops)<>'array' or jsonb_array_length(p_loops) not between 1 and 12500
       or length(p_loops::text)>250000 then raise exception 'Invalid loop selection'; end if;
    for pair in select value from jsonb_array_elements(p_loops) loop
      if jsonb_typeof(pair)<>'array' or jsonb_array_length(pair)<>2
        or not (coalesce(pair->>0,'') ~ '^[0-9]{1,5}$' and coalesce(pair->>1,'') ~ '^[0-9]{1,5}$')
        then raise exception 'Invalid loop samples'; end if;
      lo := (pair->>0)::int; hi := (pair->>1)::int;
      -- Nested ranges can revisit an earlier stem, but each closure
      -- must advance. Bound total sample reads for overlapping inputs.
      work := work + hi - lo + 1;
      if hi<=prior or hi-lo<3 or hi>=25000 or work>100000 then raise exception 'Invalid loop order or length'; end if;
      prior := hi;
      part := paceclub_private.verified_loop(a,lo,hi);
      if part is not null then
        pieces := array_append(pieces,part);
        accepted := accepted || jsonb_build_array(jsonb_build_array(lo,hi));
      end if;
    end loop;
    k := cardinality(pieces);
    if k=0 then
      return jsonb_build_object('status','rejected','note',
        'No continuous loop passed the GPS, closure and 100 m² checks. Your activity still counts.');
    end if;
    shape := extensions.st_unaryunion(extensions.st_collect(pieces));
    if extensions.st_isempty(shape) or not extensions.st_isvalid(shape) then
      raise exception 'The combined boundary is invalid.';
    end if;
    explanation := case when jsonb_array_length(p_loops)=1 then 'Loop accepted.'
      else format('%s of %s loops accepted. Shared ground counts once.',k,jsonb_array_length(p_loops)) end;
    perform 1 from public.play_zones where id=world for update;
    insert into public.territory_claims(activity_id,user_id,zone_id,status,boundary_geojson,area_m2,
      accepted_order,decision_note,loop_count,loop_samples)
    values(a.id,auth.uid(),world,'accepted',extensions.st_asgeojson(shape,15)::jsonb,
      extensions.st_area(shape::extensions.geography),nextval('paceclub_private.claim_order'),explanation,k,accepted)
    returning * into c;
    perform paceclub_private.apply_land(c,true);
    perform paceclub_private.notify(c.user_id,'claim:'||c.id,'Territory captured',explanation);
  end if;
  return jsonb_build_object('status',c.status,'note',c.decision_note,'area',c.area_m2,
    'count',c.loop_count,'ranges',c.loop_samples);
end $$;

create or replace function public.pc_open_territory(p_focus uuid default null, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare world constant uuid := '8291d677-2de4-45d3-9a94-66fff435caf1'; result jsonb;
begin
  if not paceclub_private.active_user() then raise exception 'Sign in to view territory'; end if;
  if p_offset is null or p_offset<0 then raise exception 'Invalid map page'; end if;
  with ranks as (
    select t.owner_id,p.display_name,sum(t.area_m2) area_m2,
      dense_rank() over(order by sum(t.area_m2) desc) position
    from public.territories t join public.profiles p on p.id=t.owner_id
    where t.zone_id=world and p.is_active
    group by t.owner_id,p.display_name
  ), page as (
    select t.id,t.owner_id,t.area_m2,p.display_name,paceclub_private.land_shape(t.boundary_geojson) g,
      row_number() over(order by (t.owner_id=auth.uid()) desc,t.updated_at desc,t.id) seq
    from public.territories t join public.profiles p on p.id=t.owner_id
    where t.zone_id=world and p.is_active and not paceclub_private.blocked(t.owner_id)
      and (p_focus is null or t.owner_id=p_focus)
    order by seq limit 61 offset p_offset
  ), shapes as (
    select id,owner_id,area_m2,display_name,seq,
      extensions.st_reduceprecision(extensions.st_simplifypreservetopology(g,0.000015),0.00004) approx,g
    from page where seq<=p_offset+60
  )
  select jsonb_build_object(
    'ready',paceclub_private.competitive_ready(auth.uid()),
    'board',coalesce((select jsonb_agg(b order by b.position,b.owner_id) from (
      select * from ranks where (position<=25 or owner_id=auth.uid() or owner_id=p_focus)
        and not paceclub_private.blocked(owner_id)
    ) b),'[]'::jsonb),
    'more',(select count(*)>60 from page),
    'land',coalesce((select jsonb_agg(jsonb_build_object('id',id,'owner_id',owner_id,
      'area_m2',area_m2,'display_name',display_name,
      'boundary_geojson',extensions.st_asgeojson(extensions.st_normalize(
        case when extensions.st_isempty(approx) then extensions.st_reduceprecision(g,0.00001)
             else approx end))::jsonb) order by seq) from shapes),'[]'::jsonb)
  ) into result;
  return result;
end $$;

revoke all on function paceclub_private.verified_loop(public.activities,integer,integer),
  paceclub_private.land_shape(jsonb),paceclub_private.apply_land(public.territory_claims,boolean),
  paceclub_private.replay_zone(uuid) from public,anon,authenticated;
revoke all on function public.pc_claim_loops(uuid,jsonb),public.pc_open_territory(uuid,integer)
  from public,anon,authenticated;
grant execute on function public.pc_claim_loops(uuid,jsonb),public.pc_open_territory(uuid,integer)
  to authenticated,service_role;
insert into paceclub_private.migrations(version) values('open-territory-v2') on conflict do nothing;
commit;
