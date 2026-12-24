# Database installation

| Your database | Run, in this order |
| --- | --- |
| Project already through migration 06 | [07-extend-territory-loop.sql](./07-extend-territory-loop.sql) |
| Project already through migration 05 | [06-monthly-territory.sql](./06-monthly-territory.sql), then 07 |
| Project already through migration 04 | `05-open-territory.sql`, then 06 and 07 |
| Existing working PaceClub recorder project | `03-full-app.sql`, `04-territory.sql`, then 05 through 07 |
| New, empty Supabase project | `01-new-project-schema.sql`, `02-storage-and-oauth.sql`, then 03 through 07 |

Run each complete file in SQL Editor as the project administrator. Files 01 and 02 are the original bootstrap; do not rerun them over an existing project. Files 03 and 04 add the full feature behavior without dropping existing account/activity tables.

Keep RLS enabled. Client writes are limited to owner input fields. Verification, credit, purchases, winner adjustments and territory use authenticated RPCs with explicit role checks. Raw routes are readable only by their owner and staff. Feed RPCs expose selected summaries, not raw coordinates.

## PostGIS location

04 expects the extension in `extensions`. Check an existing installation with:

```sql
select e.extname, n.nspname
from pg_extension e join pg_namespace n on n.oid=e.extnamespace
where e.extname='postgis';
```

If already installed elsewhere, keep that installation. Adapt `extensions.` type/function references in a copy of 04 and its schema check to the returned schema name. Do not drop the extension or dependent tables. Supabase’s SQL Editor is needed; a public frontend key cannot install extensions.

## Open territory

Migration 05 uses the PostGIS installation from 04, including `ST_ReducePrecision`. If the extension is installed in a different schema, adjust the qualifiers in both files. The migration preserves existing zone claims and the web app’s zone RPCs. A single inactive internal ledger row keeps the new open map separate from historic zones. It has no playable perimeter. An activity with a prior zone decision cannot claim a second time on the open map.

Mobile detects potential loops during ordinary walks and runs. Saving or uploading an activity alone leaves it off the public map. At the finish, a player can confirm a selection of loops. The phone saves the selected sample ranges locally and retries when it is online and the recording has uploaded. A blocked claim needs a manual retry after verification, competitive unlock or server upgrade.

The authenticated `pc_claim_loops` RPC reconstructs each selected boundary from verified GPS samples. Closing edges may intersect between samples or the last point may return within 15 m of an earlier edge. To avoid false captures on sharp turns, the closing gap cannot exceed one fifth of the perimeter. A loop needs at least four samples, 100 m², accuracy within 15 m, plausible speeds, no pause and no gap over 20 seconds. A broken segment does not invalidate a separate valid loop. Ordered ranges can overlap at a previous crossing. Total validation is bounded to 100,000 sample reads per request.

The server unions accepted loops into one decision per activity. Later claims transfer the overlap only. Revoking an activity or reversing a claim replays the remaining decisions. The shared map RPC returns approximate boundaries, owner names and current area. It excludes blocked members, raw samples and start or finish markers. Boundaries may still reveal visited places. A claim is separate from a community post.

## Monthly territory rewards

If 05 is installed, back up the project and run the complete [06-monthly-territory.sql](./06-monthly-territory.sql) in Supabase SQL Editor as `postgres`. It installs [Supabase Cron](https://supabase.com/docs/guides/cron/install) if needed and schedules one job. If enabling the extension fails, use **Integrations → Cron** to enable `pg_cron` and retry 06. The transaction includes the schedule. Do not rerun 05 over 06.

The current open map counts toward the first payout. At 00:00 on the first of each month in **Asia/Manila**, the server totals each active player's remaining open-map holdings. It credits the highest qualifying row once, records personal results, then clears the open map and rankings in the same transaction. Past activities, accepted claims, account balances and legacy web zones remain. No season setup is needed.

| Minimum area held | Cosmetic tokens | XP |
| ---: | ---: | ---: |
| 100 m² | 5 | 25 |
| 1,000 m² | 10 | 50 |
| 10,000 m² | 20 | 100 |
| 50,000 m² | 30 | 150 |
| 250,000 m² | 40 | 200 |
| 1,000,000 m² | 50 | 300 |

Less than 100 m² earns no monthly bonus. The server compares unrounded totals from the holdings table. Repeated laps and captured ground that someone else took cannot increase the payout. New claims must come from a GPS walk or run started and accepted in the current Manila month. An expired offline claim leaves the uploaded activity intact. A later moderator reversal recalculates the affected month's results and posts only the difference to each balance.

The scheduled job checks every hour at minute zero, including Manila midnight. It does nothing until the calendar month changes. The first map read or new claim can also catch up under the same lock if the job is delayed. Open **Territory → Tiers** on the updated app to see the countdown, projected reward and up to 12 recent results.

Run these read-only checks after installation. The first query should return one active job with schedule `0 * * * *`. The second should return the first day of this month and the next reset time in Manila. You can inspect execution history under **Integrations → Cron**.

```sql
select jobid, jobname, schedule, active
from cron.job where jobname='paceclub-monthly-territory';

select open_month, open_month + interval '1 month' as next_reset_manila
from public.play_zones where id='8291d677-2de4-45d3-9a94-66fff435caf1';
```

## Correcting a partial capture

The mobile detector now follows a narrow return path beyond the first near miss. New walks use the existing claim RPC. For a previously accepted loop, run [07-extend-territory-loop.sql](./07-extend-territory-loop.sql) after 06. This installs `pc_extend_loop` and leaves existing boundaries in place. The updated app can then offer **Saved & uploads → activity → Preview → Extend loop** if the original GPS points are still on the phone and a longer loop includes the original samples.

The owner can confirm one extension of a single accepted loop during the same open month. The server checks the verified samples, containment and continuity again. A pause, missing GPS segment or open path cannot be filled in. The original claim keeps its position in the capture order, so later players keep overlapping land. A retry of the same correction returns the existing result.

From the repository root, run `node --test database/open-territory.test.mjs database/monthly-territory.test.mjs` after installing the implementation and mobile dependencies. These tests run in memory with PostGIS, a simulated clock and a stand-in for Cron that records the scheduled SQL. They run the job manually and require no project credentials.

## Admin role

Use the trusted account UUID from Supabase Authentication → Users:

```sql
insert into paceclub_private.user_roles(user_id,role)
values ('REPLACE_WITH_USER_UUID'::uuid,'admin')
on conflict(user_id) do update set role=excluded.role;
```

Only a database administrator should run this. Use `moderator` for review-only staff. Athletes cannot grant themselves roles through the public API.

## Existing activity and membership data

The migrations leave existing submitted recordings pending until the owner/staff requests verification. New submissions verify automatically. Measurements are recalculated from reliable saved samples. A suspicious signal yields an explanation and an appeal path; sensor signals are not proof of cheating.

Active club memberships receive an initial history interval from their saved join time. Membership changes after this migration are recorded as intervals. Historic periods for already-left members cannot be reconstructed from the old schema and are not invented. New challenges require joining before the activity starts and explicitly selecting the challenge in the recorder.

## Operational rules

- Competition unlock: tutorial + 3 verified GPS activities across 2 Philippine dates.
- GPS-only rewards and competitive entries; GPX/practice are excluded.
- Daily caps use `Asia/Manila`; club goals aggregate member contributions, retaining earned credit after leaving.
- Time trials use elapsed time to a fixed distance in the first uninterrupted GPS segment. Pauses cannot improve a result.
- Finalization waits 48 hours after the end. Equal first-place scores share the prize. Moderator revocations reconcile activity, goal and finalized winner ledgers.
- Accepted territory is replayed by server acceptance order. Reversals restore earlier valid ownership. Reinstating an activity does not automatically reinstate its reversed land claim; that requires a new eligible loop under the one-claim-per-activity rule.
- Push device tokens and jobs remain private. Only the server service role can use worker RPCs.

The test harness runs PostgreSQL-compatible PGlite with PostGIS and Supabase auth/storage stubs. It never connects to your live project. Use a staging Supabase project for final service-level validation and backup your project before deployment.
