import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { database, activity, user, scalar, A, B, M } from "../implementation/setup.mjs";

const require = createRequire(import.meta.url);
require("../paceclub-mobile/tests/register.cjs");
const { detectLoops } = require("../paceclub-mobile/src/activity/loops.ts");
const sql = name => readFileSync(new URL(name, import.meta.url), "utf8");
// PGlite has no cron worker. Capture and run the real job command with a
// simulated database clock. Production exposes neither a clock nor a reset API.
const monthly = sql("./06-monthly-territory.sql")
  .replace("create extension if not exists pg_cron with schema pg_catalog;", "")
  .replaceAll("clock_timestamp()", "current_setting('test.instant')::timestamptz");
let db, original, originalArea;
const time = instant => db.query("select set_config('test.instant',$1,false)", [instant]);
const map = () => scalar(db, "select pc_open_territory()");
const claim = id => scalar(db, "select pc_claim_loops($1,'[[0,4]]')", [id]);
const walk = (owner, x, day = "2024-02-20") => activity(db, {
  owner, start: Date.parse(day+"T05:00:00Z"), points: 5,
  coords: [[x,16],[x+.0004,16],[x+.0004,16.0004],[x,16.0004],[x,16]],
});
const tick = async () => {
  await user(db,null);
  await db.exec(await scalar(db,"select command from cron.jobs"));
};
const credits = async owner => (await db.query(
  "select kind, sum(amount)::int total from reward_ledger where user_id=$1 and idempotency_key like 'territory:%' group by kind order by kind", [owner],
)).rows.map(r=>r.total);

before(async () => {
  db = await database();
  await db.exec(sql("./05-open-territory.sql"));
  await db.exec(`create schema cron;
    create table cron.jobs(name text primary key, schedule text, command text);
    create function cron.schedule(text,text,text) returns void language sql as $$
      insert into cron.jobs values ($1,$2,$3) on conflict(name) do update
      set schedule=excluded.schedule, command=excluded.command
    $$;`);
  await db.query("insert into auth.users(id) values($1),($2),($3)",[A,B,M]);
  await db.query("insert into paceclub_private.user_roles values($1,'admin')",[M]);
  for (const owner of [A,B]) {
    await user(db,owner);
    await db.query("update onboarding_answers set tutorial_completed_at=now() where user_id=$1",[owner]);
    for (const day of [10,11,12]) await activity(db,{owner,start:Date.UTC(2024,0,day)});
  }
  original=await walk(A,120);
  originalArea=(await claim(original)).area;
  await user(db,null);
  await time("2024-02-29T15:59:59Z");
  await db.exec(monthly);
  await db.exec(monthly);
  await db.exec(sql("./07-extend-territory-loop.sql"));
  await db.exec(sql("./07-extend-territory-loop.sql"));
});
beforeEach(async () => {
  await db.exec("begin");
  await user(db,A);
});
afterEach(async () => db.exec("rollback"));
after(async () => db?.close());

async function narrowWalk() {
  const coords = Array.from({length:31},(_,i)=>[i*6,0])
    .concat(Array.from({length:30},(_,i)=>[180-i*6,9+Math.sin(i/3)*3]))
    .map(([x,y])=>[124+x/111195,16+y/111195]);
  const id = await activity(db,{owner:A,start:Date.UTC(2024,1,15),points:coords.length,coords});
  const loops=detectLoops("walk",coords.map(([longitude,latitude],sample)=>({
    sample,segment:0,timestamp:sample*10000,accuracy:5,latitude,longitude,
  })));
  const old = await scalar(db,"select pc_claim_loops($1,'[[16,45]]')",[id]);
  assert.equal(old.status,"accepted");
  const extend = (range=loops[0].range) => scalar(db,"select pc_extend_loop($1,$2,$3)",[id,...range]);
  return {id,loops,old,extend};
}

test("the phone's longer narrow loop replaces a short claim once and respects newer ownership",async () => {
  const {id,loops,old,extend}=await narrowWalk();
  const later=await claim(await walk(B,124.0001));
  assert.equal(later.status,"accepted");
  await user(db,A);
  const result=await extend();
  assert.equal(result.status,"accepted");
  assert.deepEqual(result.ranges,[loops[0].range]);
  assert.ok(result.area>2*old.area);
  assert.ok(Math.abs(result.area-loops[0].area)<12);
  assert.deepEqual(await extend(),result);
  assert.equal((await map()).board.find(m=>m.owner_id===B).area_m2,later.area);
  assert.equal(await scalar(db,"select count(*)::int from territory_claims where activity_id=$1",[id]),1);
  await assert.rejects(extend([0,59]),/already been extended/);
});

test("extensions require original ownership, valid samples and a still-open month",async () => {
  const {extend}=await narrowWalk();
  for (const [owner,range,error] of [
    [B,undefined,/unavailable/],[A,[17,59],/original samples/],[A,[0,100],/GPS and closure/],
  ]) {
    await user(db,owner);
    await db.exec("savepoint invalid");
    await assert.rejects(extend(range),error);
    await db.exec("rollback to invalid");
  }
  await time("2024-03-02T00:00Z");
  await tick();
  await user(db,A);
  await assert.rejects(extend(),/already closed/);
});

test("upgrade keeps existing land, shows all tiers and schedules exactly one hourly job",async () => {
  const current=await map();
  assert.equal(current.board[0].area_m2,originalArea);
  assert.equal(Date.parse(current.monthly.reset_at),Date.parse("2024-02-29T16:00Z"));
  assert.equal(current.monthly.month_start,"2024-02-01");
  assert.deepEqual(current.monthly.history,[]);
  assert.deepEqual(current.monthly.tiers.map(t=>[t.min_m2,t.tokens,t.xp]),[
    [100,5,25],[1000,10,50],[10000,20,100],[50000,30,150],[250000,40,200],[1000000,50,300],
  ]);
  await user(db,null);
  assert.deepEqual((await db.query("select name,schedule from cron.jobs")).rows,
    [{name:"paceclub-monthly-territory",schedule:"0 * * * *"}]);
});

test("at midnight each owner earns once on remaining area, both map and ranks clear",async () => {
  await claim(await walk(B,120.0002));
  const before=(await map()).board;
  const left=before.find(b=>b.owner_id===A).area_m2;
  assert.ok(left>900 && left<1000);
  await tick();
  assert.deepEqual(await credits(A),[]);
  await time("2024-02-29T16:00:00Z");
  await tick();
  await tick();
  assert.deepEqual(await credits(A),[5,25]);
  assert.deepEqual(await credits(B),[10,50]);
  assert.equal(await scalar(db,"select count(*)::int from notifications where event_key like 'territory:%'"),2);
  await user(db,A);
  const current=await map();
  assert.deepEqual(current.board,[]);
  assert.deepEqual(current.land,[]);
  assert.deepEqual(current.monthly.history,[{month_start:"2024-02-01",area_m2:left,tokens:5,xp:25}]);
  assert.equal((await claim(original)).status,"accepted");
  assert.deepEqual((await map()).land,[]);
  await time("2025-01-01T00:00:00Z");
  assert.equal((await map()).monthly.month_start,"2025-01-01");
  assert.deepEqual(await credits(A),[5,25]);
});

test("a delayed cron job cannot mix months and old offline walks cannot refill the new map",async () => {
  const old=await walk(B,121);
  await time("2024-03-04T10:00:00Z");
  assert.equal((await claim(await walk(B,120,"2024-03-02"))).status,"accepted");
  const live=await map();
  assert.deepEqual(live.board.map(b=>b.owner_id),[B]);
  assert.deepEqual(live.monthly.history,[]);
  await tick();
  assert.deepEqual(await credits(A),[10,50]);
  await user(db,B);
  await assert.rejects(claim(old),e=>e.code==="PT410");
});

test("a map read can catch up and historical moderation reconciles without resurrecting land",async () => {
  const stolen=await walk(B,120);
  await claim(stolen);
  await time("2024-03-10T01:00:00Z");
  assert.deepEqual((await map()).land,[]);
  const fresh=await walk(B,122,"2024-03-03");
  await claim(fresh);
  const oldId=await scalar(db,"select id from territory_claims where activity_id=$1",[stolen]);
  await user(db,M);
  await db.query("select pc_reverse_claim($1,'Test reversal')",[oldId]);
  assert.deepEqual((await map()).board.map(b=>b.owner_id),[B]);
  await user(db,null);
  assert.deepEqual(await credits(A),[10,50]);
  assert.deepEqual(await credits(B),[0,0]);
  await user(db,M);
  await db.query("select pc_revoke_activity($1,'Test revocation')",[fresh]);
  assert.deepEqual((await map()).land,[]);
  await user(db,A);
  assert.equal((await map()).monthly.history[0].area_m2,originalArea);
});

test("a failed credit rolls back the reset with the map and ledger intact",async () => {
  await user(db,null);
  await db.exec("alter table reward_ledger add constraint simulate_failure check(idempotency_key not like 'territory:%')");
  await time("2024-03-01T00:01:00Z");
  await db.exec("savepoint attempted");
  await assert.rejects(tick(),/simulate_failure/);
  await db.exec("rollback to attempted");
  assert.equal(await scalar(db,"select count(*)::int from territories"),1);
  assert.deepEqual(await credits(A),[]);
  await db.exec("alter table reward_ledger drop constraint simulate_failure");
  await tick();
  assert.deepEqual(await credits(A),[10,50]);
});

test("thresholds are inclusive, fractional remnants stay below and the top award is capped",async () => {
  await user(db,null);
  for (const [size,expected] of [
    [99.99,[]],[100,[5,25]],[999.99,[5,25]],[1000,[10,50]],[10000,[20,100]],
    [50000,[30,150]],[250000,[40,200]],[1000000,[50,300]],[9000000,[50,300]],
  ]) {
    await db.exec("savepoint tier");
    await db.query("update territories set area_m2=$1 where owner_id=$2",[size,A]);
    await time("2024-03-01T00:00:00Z");
    await tick();
    assert.deepEqual(await credits(A),expected);
    await db.exec("rollback to tier");
  }
});

test("legacy zone land stays separate and inactive accounts earn no monthly credits",async () => {
  await user(db,M);
  const zone=await scalar(db,"select pc_create_zone($1,$2::jsonb)",["Test park",JSON.stringify({
    type:"Polygon",coordinates:[[[118,15],[118.002,15],[118.002,15.002],[118,15.002],[118,15]]],
  })]);
  const id=await activity(db,{owner:B,points:5,coords:[
    [118.0003,15.0003],[118.0007,15.0003],[118.0007,15.0007],[118.0003,15.0007],[118.0003,15.0003],
  ]});
  const old=await scalar(db,"select pc_claim_territory($1,$2)",[id,zone]);
  await user(db,null);
  await db.query("update profiles set is_active=false where id=$1",[A]);
  await time("2024-03-01T00:00:00Z");
  await tick();
  assert.deepEqual(await credits(A),[]);
  assert.deepEqual(await credits(B),[]);
  assert.equal(await scalar(db,"select count(*)::int from territories where claim_id=$1",[old]),1);
});

test("clients cannot initiate a payout, read private tables or bypass the wrapper",async () => {
  for (const fn of ["pay_territory(date)","roll_territory_month()","pc_open_territory(uuid,integer)","rebuild_land(uuid,date)"]) {
    assert.equal(await scalar(db,"select has_function_privilege('authenticated',$1,'execute')",["paceclub_private."+fn]),false);
  }
  assert.equal(await scalar(db,"select has_table_privilege('authenticated','paceclub_private.territory_results','select')"),false);
  await db.exec("reset role; set role anon");
  await assert.rejects(map(),/permission/);
});
