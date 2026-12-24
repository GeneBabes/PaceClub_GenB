-- After 06. No existing claim changes until its owner confirms a longer loop.
begin;
do $$ begin
  if not exists (select 1 from paceclub_private.migrations where version='monthly-territory-v1') then
    raise exception 'Install 06-monthly-territory.sql before extending saved loops.';
  end if;
end $$;
alter table public.territory_claims add column if not exists loop_extended_at timestamptz;

create or replace function public.pc_extend_loop(p_activity uuid,p_first integer,p_last integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  world constant uuid := '8291d677-2de4-45d3-9a94-66fff435caf1';
  a public.activities; c public.territory_claims; live date;
  old_shape extensions.geometry; larger extensions.geometry; area numeric;
  ranges jsonb := jsonb_build_array(jsonb_build_array(p_first,p_last));
begin
  if not paceclub_private.owns_activity(p_activity) then raise exception 'Activity unavailable'; end if;
  select * into strict a from public.activities where id=p_activity for update;
  if a.source<>'gps' or a.activity_type not in ('walk','run') or a.status<>'verified'
     or not paceclub_private.competitive_ready(auth.uid()) then
    raise exception 'An eligible verified walk or run is required.';
  end if;
  if p_first is null or p_last is null or p_first not between 0 and 24999
     or p_last not between p_first+3 and 24999 then raise exception 'Invalid sample range.'; end if;

  -- Use the same lock order as claim and revocation. Re-check the status
  -- after acquiring the map lock in case a moderator reversed this claim.
  perform 1 from public.play_zones where id=world for update;
  live:=paceclub_private.roll_territory_month();
  select * into c from public.territory_claims
    where activity_id=p_activity and zone_id=world and user_id=auth.uid() for update;
  if not found or c.status<>'accepted' or c.loop_count is distinct from 1
     or c.loop_samples is null or jsonb_array_length(c.loop_samples)<>1 then
    raise exception 'Only a single accepted open-map loop can be extended.';
  end if;
  if c.territory_month is distinct from live then raise exception 'This map has already closed.'; end if;

  -- Retrying a successful request after a lost response is harmless.
  if c.loop_samples<>ranges then
    if c.loop_extended_at is not null then raise exception 'This loop has already been extended.'; end if;
    if p_first>(c.loop_samples->0->>0)::integer or p_last<=(c.loop_samples->0->>1)::integer then
      raise exception 'The longer loop must include the original samples and continue farther.';
    end if;
    larger:=paceclub_private.verified_loop(a,p_first,p_last);
    if larger is null then raise exception 'The longer loop did not pass the GPS and closure checks.'; end if;
    old_shape:=paceclub_private.land_shape(c.boundary_geojson);
    -- A crossing can describe another face even when the sample ranges
    -- overlap. Only permit a true extension, allowing sub-metre rounding.
    if extensions.st_area(extensions.st_difference(old_shape,larger)::extensions.geography)>0.25 then
      raise exception 'The new loop must surround the original territory.';
    end if;
    larger:=extensions.st_union(old_shape,larger);
    area:=extensions.st_area(larger::extensions.geography);
    if area<=c.area_m2+1 or not extensions.st_isvalid(larger) then
      raise exception 'No larger valid loop was found.';
    end if;
    update public.territory_claims set boundary_geojson=extensions.st_asgeojson(larger,15)::jsonb,
      area_m2=area,loop_samples=ranges,loop_extended_at=clock_timestamp(),
      decision_note='Longer loop verified. Later claims keep their priority.'
      where id=c.id returning * into c;
    -- Keep the same claim, order and month. A later player's overlap stays theirs.
    perform paceclub_private.replay_zone(world);
  end if;
  return jsonb_build_object('status',c.status,'ranges',c.loop_samples,'count',c.loop_count,
                           'area',c.area_m2,'note',c.decision_note);
end $$;
revoke all on function public.pc_extend_loop(uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.pc_extend_loop(uuid,integer,integer) to authenticated,service_role;
insert into paceclub_private.migrations(version) values('extend-territory-loop-v1') on conflict do nothing;
commit;
