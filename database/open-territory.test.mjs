// In-memory PostGIS only. Run with node --test database/open-territory.test.mjs
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { database, activity, user, scalar, A, B, M } from "../implementation/setup.mjs";
const require = createRequire(import.meta.url);
require("../paceclub-mobile/tests/register.cjs");
const { detectLoops } = require("../paceclub-mobile/src/activity/loops.ts");
const sql = readFileSync(new URL("./05-open-territory.sql", import.meta.url), "utf8");
let db;
const square = (x, y = 16) => [[x,y],[x+.0004,y],[x+.0004,y+.0004],[x,y+.0004],[x,y]];
const walk = (owner, coords, options = {}) =>
  activity(db, { owner, coords, points: coords.length, ...options });
const claim = (id, ranges = [[0,4]]) => scalar(db, "select pc_claim_loops($1,$2)", [id,JSON.stringify(ranges)]);
const world = () => scalar(db, "select pc_open_territory()");
const owned = async owner => Number((await world()).board.find(r => r.owner_id === owner)?.area_m2 ?? 0);
const hints = coords => detectLoops("walk", coords.map(([longitude, latitude], i) => ({
  longitude, latitude, accuracy: 5, segment: 0, timestamp: i * 10000, sample: i,
}))).map(l => l.range);

before(async () => {
  db = await database();
  await db.exec(sql);
  await db.exec(sql);
  await db.query("insert into auth.users(id) values($1),($2),($3)", [A,B,M]);
  await db.query("insert into paceclub_private.user_roles values($1,'admin')", [M]);
  for (const owner of [A,B]) {
    await user(db,owner);
    await db.query("update onboarding_answers set tutorial_completed_at=now() where user_id=$1",[owner]);
    for (let i = 1; i <= 3; i++) await activity(db,{owner,start:Date.now()-i*86400000});
  }
});
after(async () => db?.close());

test("open map requires no play zone, unions two mobile loops, hides exact paths and retries once", async () => {
  const route = [...square(120), [119.9996,16],[119.9996,15.9996],[120,15.9996],[120,16]];
  const ranges = hints(route);
  assert.equal(ranges.length,2);
  const id = await walk(A,route);
  assert.equal(await scalar(db,"select count(*)::int from play_zones"),0);
  const before = await owned(A);
  const result = await claim(id,ranges);
  assert.equal(result.status,"accepted");
  assert.equal(result.count,2);
  assert.ok(result.area>3600 && result.area<4000);
  assert.deepEqual(await claim(id,ranges),result);
  assert.ok(Math.abs((await owned(A)) - before - result.area)<0.05);
  await user(db,B);
  assert.equal(await scalar(db,"select count(*)::int from territories"),0);
  assert.equal(await scalar(db,"select count(*)::int from territory_claims"),0);
  const map = await world();
  assert.equal(map.land.length,1);
  assert.deepEqual(Object.keys(map.land[0]).sort(),["area_m2","boundary_geojson","display_name","id","owner_id"]);
  await assert.rejects(claim(id,ranges), /unavailable/);
});

test("later loops take only overlap, same-owner repeats count once, reversal restores land", async () => {
  const first = await walk(A,square(121));
  const result = await claim(first);
  const repeat = await walk(A,[...square(121),...square(121).slice(1)]);
  const twice = await claim(repeat,[[0,4],[4,8]]);
  assert.equal(twice.area,result.area);
  const before = await owned(A);
  const b = await walk(B,square(121.0002));
  const stolen = await claim(b);
  assert.ok(Math.abs(before - await owned(A) - result.area/2)<0.2);
  assert.equal(await owned(B),stolen.area);
  const key = await scalar(db,"select id from territory_claims where activity_id=$1",[b]);
  await user(db,M);
  await db.query("select pc_reverse_claim($1,'Test reversal')",[key]);
  assert.equal(await owned(A),before);
  assert.equal(await owned(B),0);
  await user(db,B);
  assert.equal((await claim(b)).status,"reversed");
});

test("crossing between samples and near reconnect agree with the phone, revocation undoes all",async () => {
  const coords = [[122,16],[122.0006,16],[122.0006,16.0004],[122.0003,16.0004],[122.0003,15.9998]];
  const id = await walk(A,coords);
  const before = await owned(A);
  const result = await claim(id,hints(coords));
  assert.equal(result.status,"accepted");
  assert.ok(result.area>1300 && result.area<1500);
  await user(db,M);
  await db.query("select pc_revoke_activity($1,'Revocation test')",[id]);
  assert.equal(await owned(A),before);
  const near = square(123);
  near[4][1] += .0001;
  const nearId = await walk(A,near);
  assert.equal((await claim(nearId,hints(near))).status,"accepted");
});

test("a figure eight can capture both lobes or just the final one, tiny repeated laps fail",async () => {
  const coords = [[125,16],[125.0003,16.0003],[125,16.0003],[125.0003,16],[125,16]];
  const ranges = hints(coords);
  assert.deepEqual(ranges,[[0,3],[0,4]]);
  const second = await claim(await walk(A,coords),ranges.slice(1));
  assert.ok(second.area>250 && second.area<280);
  const both = await claim(await walk(A,coords),ranges);
  assert.equal(both.count,2);
  assert.ok(Math.abs(both.area-2*second.area)<0.1);
  const tiny = [[126,16],[126.00008,16],[126.00008,16.00008],[126,16.00008],[126,16]];
  const twice = [...tiny, ...tiny.slice(1)];
  assert.deepEqual(hints(twice),[]);
  assert.equal((await claim(await walk(A,twice),[[0,8]])).status,"rejected");
});

test("a trail crossing the date line takes a small local patch, never the opposite side of the planet", async () => {
  const coords = square(179.9998).map(([lon,lat])=>[lon>180 ? lon-360 : lon,lat]);
  const id = await walk(B,coords);
  const result = await claim(id,hints(coords));
  assert.equal(result.status,"accepted");
  assert.ok(result.area>1800 && result.area<2000);
  assert.equal((await world()).land[0].boundary_geojson.type,"MultiPolygon");
});

test("an excursion can rejoin a previous loop and take only the additional area", async () => {
  const coords = [...square(119),[119,15.9996],[119.0005,15.9996],[119.0005,16.0002],[119.00035,16.0002]];
  const ranges = hints(coords);
  assert.deepEqual(ranges,[[0,4],[1,8]]);
  const id = await walk(A,coords);
  const result = await claim(id,ranges);
  assert.equal(result.count,2);
  assert.ok(result.area>4200 && result.area<4700);
});

test("bad GPS in one loop does not invalidate a second intact loop across a pause", async () => {
  await user(db,A);
  const start = Date.now() - 600000;
  const coords = [...square(127), ...square(128)];
  const id = await scalar(db,"insert into activities(user_id,activity_type,source,started_at) values($1,'walk','gps',$2) returning id",[A,new Date(start)]);
  for (const [i,[x,y]] of coords.entries()) {
    await db.query("insert into activity_points(activity_id,sample_number,recorded_at,latitude,longitude,accuracy_m) values($1,$2,$3,$4,$5,$6)",
      [id,i,new Date(start+i*10000),y,x,i===1 ? 23 : 4]);
  }
  await db.query(`update activities set ended_at=$2,sensor_summary='{"segment_starts":[0,5]}' where id=$1`,[id,new Date(start+90000)]);
  await db.query("select pc_set_activity_status($1,'completed')",[id]);
  await db.query("select pc_set_activity_status($1,'submitted')",[id]);
  const result = await claim(id,[[0,4],[5,9]]);
  assert.equal(result.status,"accepted");
  assert.equal(result.count,1);
  assert.deepEqual(result.ranges,[[5,9]]);
  assert.ok(result.area>1800 && result.area<2000);
});

test("blocked players cannot use focused map requests to look up one another's land",async () => {
  await user(db,B);
  await db.query("insert into user_blocks(blocker_id,blocked_id) values($1,$2)",[B,A]);
  const map = await scalar(db,"select pc_open_territory($1,0)",[A]);
  assert.equal(map.land.length,0);
  assert.ok(!map.board.find(b => b.owner_id===A));
  await db.query("delete from user_blocks where blocker_id=$1 and blocked_id=$2",[B,A]);
});

test("legacy zone play stays separate from open-map ownership",async () => {
  await user(db,M);
  const zone = await scalar(db,"select pc_create_zone($1,$2::jsonb)",["Test park",JSON.stringify({
    type:"Polygon",coordinates:[[[118,15],[118.002,15],[118.002,15.002],[118,15.002],[118,15]]],
  })]);
  const id = await walk(B,square(118.0003,15.0003));
  const before = await owned(B);
  const old = await scalar(db,"select pc_claim_territory($1,$2)",[id,zone]);
  assert.equal(await scalar(db,"select count(*)::int from territories where claim_id=$1",[old]),1);
  assert.equal(await owned(B),before);
  await assert.rejects(claim(id),/play-zone decision/);
  await user(db,M);
  await db.query("select pc_reverse_claim($1,'Reversal test')",[old]);
  assert.equal(await scalar(db,"select count(*)::int from territories where claim_id=$1",[old]),0);
});

test("pauses, impossible ranges, imports, rides and unqualified accounts cannot capture",async () => {
  const bend = [[120,16],[120.00005,16],[120.0001,16],[120.0002,16],[120.00005,16.00013]];
  assert.equal((await claim(await walk(A,bend))).status,"rejected");
  const id = await walk(A,square(124));
  await assert.rejects(claim(id,[[0,4],[0,4]]),/order/);
  await assert.rejects(claim(id,[[0,90000]]),/order/);
  await assert.rejects(claim(id,[[120.123,16.456]]),/samples/);
  assert.equal((await claim(id,[[0,3]])).status,"rejected");
  const imported = await walk(A,square(124),{source:"gpx"});
  await assert.rejects(claim(imported),/GPS/);
  await assert.rejects(claim(await walk(A,square(124),{type:"ride"})),/GPS/);
  assert.equal((await claim(await walk(M,square(124)))).status,"blocked");
  await user(db,null);
  const check = async (metadata) => scalar(db,
    "select paceclub_private.verified_loop(jsonb_populate_record(a,jsonb_build_object('sensor_summary',$2::jsonb)),0,4) is null from activities a where id=$1",
    [id,JSON.stringify(metadata)]);
  assert.equal(await check({segment_starts:[0,2]}),true);
  assert.equal(await check({segment_starts:[0]}),false);
  await db.exec("set role anon");
  await assert.rejects(world(),/permission/);
  await assert.rejects(claim(id),/permission/);
});
