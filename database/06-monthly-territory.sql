-- Run once after 05-open-territory.sql as postgres. Only the open map rotates.
begin;

-- Keep the current map for the first payout, including claims made before
-- installation. The inactive open-map row is also the lock taken by 05.
alter table public.play_zones add column if not exists open_month date;
alter table public.territory_claims add column if not exists territory_month date;
update public.play_zones
set open_month=date_trunc('month',clock_timestamp() at time zone 'Asia/Manila')::date
where id='8291d677-2de4-45d3-9a94-66fff435caf1' and open_month is null;
update public.territory_claims c set territory_month=z.open_month
from public.play_zones z where c.zone_id=z.id and z.open_month is not null
  and c.territory_month is null;
create index if not exists pc_monthly_claims on public.territory_claims(territory_month,accepted_order)
  where territory_month is not null and status='accepted';

create table if not exists paceclub_private.territory_results (
  user_id uuid references public.profiles(id) on delete cascade,
  month_start date,
  eligible boolean not null,
  area_m2 numeric not null default 0,
  tokens integer not null default 0,
  xp integer not null default 0,
  revision integer not null default 0,
  needs_review boolean not null default false,
  primary key(user_id,month_start)
);
revoke all on paceclub_private.territory_results from public,anon,authenticated;
create index if not exists pc_monthly_review on paceclub_private.territory_results(month_start)
  where needs_review;

-- The phone reads these same thresholds. Only the highest tier pays.
create or replace function paceclub_private.territory_tiers()
returns table(min_m2 integer,tokens integer,xp integer)
language sql immutable set search_path='' as $$
  values (100,5,25), (1000,10,50), (10000,20,100),
         (50000,30,150), (250000,40,200), (1000000,50,300)
$$;

-- Call under the open-map lock. The caller has prepared the non-overlapping
-- holdings for this month. Store zero-area participants too, so a later
-- reversal can restore their credit without changing eligibility at cutoff.
create or replace function paceclub_private.pay_territory(p_month date)
returns void language plpgsql set search_path='' as $$
declare
  world constant uuid := '8291d677-2de4-45d3-9a94-66fff435caf1';
  r record; event text; label text := to_char(p_month,'YYYY-MM');
begin
  insert into paceclub_private.territory_results(user_id,month_start,eligible)
  select distinct c.user_id,p_month,p.is_active
  from public.territory_claims c join public.profiles p on p.id=c.user_id
  where c.zone_id=world and c.territory_month=p_month and c.status='accepted'
  on conflict(user_id,month_start) do nothing;

  for r in
    with held as (
      select owner_id,sum(area_m2) area from public.territories
      where zone_id=world group by owner_id
    )
    select s.*,coalesce(h.area,0) final_area,
      coalesce(t.tokens,0) new_tokens,coalesce(t.xp,0) new_xp
    from paceclub_private.territory_results s
    left join held h on h.owner_id=s.user_id
    left join lateral (
      select * from paceclub_private.territory_tiers()
      where min_m2<=h.area and s.eligible order by min_m2 desc limit 1
    ) t on true
    where s.month_start=p_month
  loop
    update paceclub_private.territory_results
    set area_m2=r.final_area,tokens=r.new_tokens,xp=r.new_xp,
        revision=r.revision+1,needs_review=false
    where user_id=r.user_id and month_start=p_month;
    if (r.tokens,r.xp)=(r.new_tokens,r.new_xp) then continue; end if;
    event:='territory:'||label||':'||r.revision;
    insert into public.reward_ledger(user_id,kind,amount,reason,idempotency_key)
    select r.user_id,k,delta,'Monthly territory '||label,event
    from (values ('coins',r.new_tokens-r.tokens),('xp',r.new_xp-r.xp)) v(k,delta)
    where delta<>0;
    perform paceclub_private.notify(r.user_id,event,
      case when r.revision=0 then 'Monthly territory reward' else 'Territory reward corrected' end,
      format('%s · %s m² held. Your total for the month is %s tokens and %s XP.',
        label,r.final_area,r.new_tokens,r.new_xp));
  end loop;
end $$;

-- Cron, map reads and claims share the same clock. A delayed job cannot
-- carry old land into a new claim. Empty intervening months pay nothing.
create or replace function paceclub_private.roll_territory_month()
returns date language plpgsql set search_path='' as $$
declare
  world constant uuid := '8291d677-2de4-45d3-9a94-66fff435caf1';
  current_map date; today date;
begin
  select open_month into strict current_map from public.play_zones where id=world;
  today:=date_trunc('month',clock_timestamp() at time zone 'Asia/Manila')::date;
  if current_map=today then return current_map; end if;
  select open_month into strict current_map from public.play_zones where id=world for update;
  today:=date_trunc('month',clock_timestamp() at time zone 'Asia/Manila')::date;
  if current_map<today then
    perform paceclub_private.pay_territory(current_map);
    delete from public.territories where zone_id=world;
    update public.play_zones set open_month=today where id=world;
  end if;
  return today;
end $$;

-- Both 04 moderation RPCs and 05 claims already lock the world row.
-- No client supplies a month. Old uploads still count as activities.
create or replace function paceclub_private.stamp_territory_month()
returns trigger language plpgsql set search_path='' as $$
declare active_month date;
begin
  active_month:=paceclub_private.roll_territory_month();
  if tg_op='INSERT' then
    if not exists (
      select 1 from public.activities where id=new.activity_id
      and date_trunc('month',started_at at time zone 'Asia/Manila')::date=active_month
    ) then
      raise exception using errcode='PT410',
        message='This map has closed. Your activity is saved. Record a new walk or run this month to claim land.';
    end if;
    new.territory_month:=active_month;
  elsif old.status='accepted' and new.status='reversed' and old.territory_month<active_month then
    update paceclub_private.territory_results set needs_review=true
      where month_start=old.territory_month and user_id=old.user_id;
  end if;
  return new;
end $$;
create or replace trigger pc_stamp_territory_month
before insert or update of status on public.territory_claims
for each row when (new.zone_id='8291d677-2de4-45d3-9a94-66fff435caf1')
execute function paceclub_private.stamp_territory_month();

create or replace function paceclub_private.rebuild_land(p_zone uuid,p_month date)
returns void language plpgsql set search_path='' as $$
declare c public.territory_claims;
begin
  delete from public.territories where zone_id=p_zone;
  for c in select * from public.territory_claims where zone_id=p_zone and status='accepted'
           and territory_month is not distinct from p_month order by accepted_order,id loop
    perform paceclub_private.apply_land(c,false);
  end loop;
end $$;

-- 04 calls this immediately after a reversal, still inside the transaction.
-- Rebuild any affected past totals, reconcile the difference and always
-- restore only the live month before commit. Legacy zones use NULL.
create or replace function paceclub_private.replay_zone(p_zone uuid)
returns void language plpgsql security definer set search_path='' as $$
declare live date; past date;
begin
  select open_month into strict live from public.play_zones where id=p_zone for update;
  if live is not null then
    for past in select distinct month_start from paceclub_private.territory_results
                where needs_review and month_start<live loop
      perform paceclub_private.rebuild_land(p_zone,past);
      perform paceclub_private.pay_territory(past);
    end loop;
  end if;
  perform paceclub_private.rebuild_land(p_zone,live);
end $$;

-- Preserve 05's map privacy, filtering and pagination. Only the signed-in
-- player receives their own monthly results, even when viewing another owner.
do $$ begin
  if to_regprocedure('paceclub_private.pc_open_territory(uuid,integer)') is null then
    alter function public.pc_open_territory(uuid,integer) set schema paceclub_private;
  end if;
end $$;
create or replace function public.pc_open_territory(p_focus uuid default null,p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare live date; atlas jsonb;
begin
  if not paceclub_private.active_user() then raise exception 'Sign in to view territory'; end if;
  live:=paceclub_private.roll_territory_month();
  atlas:=paceclub_private.pc_open_territory(p_focus,p_offset);
  return atlas || jsonb_build_object('monthly',jsonb_build_object(
    'month_start',live,
    'server_now',clock_timestamp(),
    'reset_at',(live+interval '1 month') at time zone 'Asia/Manila',
    'tiers',(select jsonb_agg(t order by min_m2) from paceclub_private.territory_tiers() t),
    'history',coalesce((select jsonb_agg(h order by month_start desc) from (
      select month_start,area_m2,tokens,xp from paceclub_private.territory_results
      where user_id=auth.uid() order by month_start desc limit 12
    ) h),'[]'::jsonb)
  ));
end $$;

revoke all on function paceclub_private.territory_tiers(),paceclub_private.pay_territory(date),
  paceclub_private.roll_territory_month(),paceclub_private.stamp_territory_month(),
  paceclub_private.rebuild_land(uuid,date),paceclub_private.replay_zone(uuid),
  paceclub_private.pc_open_territory(uuid,integer) from public,anon,authenticated,service_role;
revoke all on function public.pc_open_territory(uuid,integer) from public,anon,authenticated;
grant execute on function public.pc_open_territory(uuid,integer) to authenticated,service_role;

-- Hourly at minute zero includes Manila midnight. The function exits on
-- every subsequent tick until the next calendar month.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('paceclub-monthly-territory','0 * * * *',
  'select paceclub_private.roll_territory_month()');
insert into paceclub_private.migrations(version) values('monthly-territory-v1') on conflict do nothing;
commit;
