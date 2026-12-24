require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { detectLoops, loopTracker } = require("../src/activity/loops.ts");
const { createActivity, finishActivity } = require("../src/activity/model.ts");
const { queueClaim, sendClaim, longerLoop, extendClaim } = require("../src/activity/claims.ts");
const { projection, timeToReset, countdown, monthName } = require("../src/activity/territory-month.ts");

const points = (pairs, lon = 120) => pairs.map(([x, y], sample) => ({
  longitude: (lon + x / 111195 + 540) % 360 - 180, latitude: y / 111195,
  timestamp: sample * 10000, accuracy: 5, sample, segment: 0,
}));
const square = [[0,0],[40,0],[40,40],[0,40],[0,0]];
const square2 = [[-40,0],[-40,-40],[0,-40],[0,0]];
const loops = route => detectLoops("walk",route);

test("a 61-fix narrow return keeps growing past the first near miss even as the gap widens", () => {
  const route = Array.from({length:31},(_,i)=>[i*6,0])
    .concat(Array.from({length:30},(_,i)=>[180-i*6,9+Math.sin(i/3)*3]));
  const p = points(route);
  const tracker = loopTracker("walk");
  p.slice(0,46).forEach(tracker.append);
  const partial = tracker.loops()[0];
  assert.ok(partial.area>750 && partial.area<900);
  p.slice(46).forEach(tracker.append);
  const full = tracker.loops();
  assert.equal(full.length,1);
  assert.equal(full[0].range[1],60);
  assert.ok(full[0].range[0]<=1 && full[0].area>1650 && full[0].area<1700);
  assert.ok(full[0].gap>partial.gap);
  const saved = {status:"accepted",ranges:[partial.range],area:partial.area};
  assert.equal(longerLoop(saved,full),full[0]);
  assert.equal(longerLoop(saved,[partial]),undefined);
  assert.equal(longerLoop({...saved,status:"reversed"},full),undefined);
  assert.equal(longerLoop({...saved,ranges:[partial.range,[46,59]]},full),undefined);
  assert.deepEqual(loops(p),full);
  assert.deepEqual(detectLoops("run",p),full);
  const bend = points(route.map(([x,y],i)=>[x,i>30 ? y+4 : y]));
  const wider = loops(bend);
  assert.equal(wider.length,1);
  assert.equal(wider[0].range[1],60);
  assert.ok(wider[0].area>2300);
  for(const fix of p.slice(46)) fix.segment=1;
  assert.deepEqual(loops(p),[partial]);
});

test("a loop closes near any earlier edge and improves as the runner approaches it", () => {
  const p = points([[0,0],[60,0],[60,50],[25,50],[25,14],[25,8],[25,-18],[90,-18]]);
  assert.equal(loops(p.slice(0,4)).length,0);
  const tracker = loopTracker("run");
  for (const fix of p.slice(0,5)) tracker.append(fix);
  const first = tracker.loops()[0];
  assert.ok(Math.abs(first.gap - 14) < 0.01);
  tracker.append(p[5]);
  assert.ok(tracker.loops()[0].gap < first.gap);
  p.slice(6).forEach(tracker.append);
  assert.equal(tracker.loops().length,1);
  const loop = tracker.loops()[0];
  assert.deepEqual(loop.range,[0,6]);
  assert.equal(loop.gap,0);
  assert.ok(Math.abs(loop.area-1750)<1);
  assert.deepEqual(loop.shape.coordinates[0][0],loop.shape.coordinates[0].at(-1));
  assert.deepEqual(tracker.loops(),detectLoops("run",JSON.parse(JSON.stringify(p))));
});

test("returning to a trail mid-activity captures multiple loops and excludes the approach", () => {
  const p = points([[-40,40],...square,...square2,[60,0]]);
  const result = loops(p);
  assert.deepEqual(result.map(l => l.range), [[1,5],[5,9]]);
  assert.ok(result.every(l => Math.abs(l.area - 1600) < 1));
  assert.deepEqual(detectLoops("ride",p),[]);
  const eight = loops(points([[0,0],[30,30],[0,30],[30,0],[0,0]]));
  assert.deepEqual(eight.map(l => Math.round(l.area)),[225,225]);
});

test("a second excursion can connect back to a different edge of a completed loop", () => {
  const route = points([...square,[0,-40],[50,-40],[50,20],[35,20]]);
  const result = loops(route);
  assert.equal(result.length,2);
  assert.deepEqual(result[1].range,[1,8]);
  assert.equal(result[1].gap,0);
});

test("pauses, missing samples, weak fixes, GPS jumps and long gaps never close a loop", () => {
  for (const change of [{segment:1}, {sample:6}, {accuracy:16}, {timestamp:41000},
      {timestamp:10001}, {longitude:130}, {latitude:NaN}]) {
    const p = points([...square,...square2]);
    Object.assign(p[2],change);
    const result = loops(p);
    assert.equal(result.length,1,JSON.stringify(change));
    assert.deepEqual(result[0].range,[4,8]);
  }
  assert.deepEqual(loops(points([[0,0],[40,0],[40,40],[0,40],[0,16]])),[]);
  assert.deepEqual(loops(points([[0,0],[40,0],[20,0],[0,0]])),[]);
});

test("two tiny laps cannot impersonate one qualifying loop, real laps across the date line work", () => {
  const circle = radius => points(Array.from({length: 41}, (_, i) =>
    [radius * Math.cos(i*Math.PI/10),radius * Math.sin(i*Math.PI/10)]),179.99995);
  assert.equal(loops(circle(5)).length,0);
  const result = loops(circle(30));
  assert.equal(result.length,2);
  assert.ok(result.every(l => l.area>2700 && l.area<2850));
});

test("long GPS tracks can close well after sample 2000", () => {
  const route = Array.from({length:5001}, (_,i) =>
    [4000 * Math.cos(i*Math.PI/2500),4000 * Math.sin(i*Math.PI/2500)]);
  const result = loops(points(route));
  assert.equal(result.length,1);
  assert.deepEqual(result[0].range,[0,5000]);
});

test("densely sampled sharp turns do not close phantom triangles in a figure eight", () => {
  const corners = [[-54,46],[39,-47],[-54,-47],[39,46],[-54,46]];
  const route = [corners[0]];
  for (let i = 1; i < corners.length; i++) {
    const [x,y] = corners[i-1], dx = corners[i][0]-x, dy = corners[i][1]-y;
    const steps = Math.ceil(Math.hypot(dx,dy)/7);
    for (let j = 1; j <= steps; j++) route.push([x+dx*j/steps,y+dy*j/steps]);
  }
  const result = loops(points(route));
  assert.equal(result.length,2);
  assert.ok(result.every(l => Math.abs(l.area - 93*93/4) < 1));
});

const draft = {
  ...finishActivity(createActivity("walk","owner","walk",10000),100000),
  activeMs:90000,pointCount:9,distanceM:320,
};
const account = (rpc,user="owner") => ({auth:{getUser:async()=>({data:{user:{id:user}}})},rpc});

test("an explicit correction sends only sample numbers and retains the original on failure", async () => {
  const prior = {status:"accepted",area:533,ranges:[[16,45]]};
  const saved = {...draft,sync:"synced",pointCount:61,territory:prior};
  const api = account(async(name,args) => {
    assert.equal(name,"pc_extend_loop");
    assert.deepEqual(args,{p_activity:"walk",p_first:1,p_last:60});
    return {data:{status:"accepted",area:1660,ranges:[[1,60]]}};
  });
  await assert.rejects(extendClaim(api,saved,[16,45]),/longer/);
  await assert.rejects(extendClaim(account(api.rpc,"other"),saved,[1,60]),/recording account/);
  await assert.rejects(extendClaim(account(async()=>({error:{code:"PGRST202"}})),saved,[1,60]),/original claim/);
  assert.deepEqual(saved.territory,prior);
  const result = await extendClaim(api,saved,[1,60]);
  assert.equal(result.area,1660);
  assert.deepEqual(result.ranges,[[1,60]]);
});

test("only explicitly selected loops can be sent, after upload, by the recording account", async () => {
  const calls = [];
  const api = account(async (...args) => {
    calls.push(args);
    return {data:{status:"accepted",count:1,area:1599}};
  });
  const queued = queueClaim(draft,[[4,8]]);
  assert.equal(queued.sync,"queued");
  assert.equal(draft.territory,undefined);
  await assert.rejects(sendClaim(api,{...draft,sync:"synced"}));
  await assert.rejects(sendClaim(api,queued));
  assert.throws(()=>queueClaim(queued,[[0,4]]));
  assert.throws(()=>queueClaim({...draft,type:"ride"},[[0,4]]));
  assert.throws(()=>queueClaim(draft,[[4,9]]));
  assert.throws(()=>queueClaim(draft,[]));
  const ready = {...queued,sync:"synced"};
  await assert.rejects(sendClaim(account(api.rpc,"other"),ready),/recording account/);
  assert.deepEqual(calls,[]);
  assert.equal((await sendClaim(api,ready)).status,"accepted");
  assert.deepEqual(calls,[["pc_claim_loops",{p_activity:"walk",p_loops:[[4,8]]}]]);
});

test("offline requests keep their selection, unavailable servers surface a retry without reupload", async () => {
  const ready = queueClaim({...draft,sync:"synced"},[[0,4],[4,8]]);
  const partial = await sendClaim(account(async()=>({data:{status:"accepted",ranges:[[4,8]],count:1}})),ready);
  assert.deepEqual(partial.ranges,[[4,8]]);
  await assert.rejects(sendClaim(account(async()=>({error:{message:"offline"}})),ready),/offline/);
  assert.equal(ready.territory.status,"queued");
  const blocked = await sendClaim(account(async()=>({error:{code:"PGRST202"}})),ready);
  assert.equal(blocked.status,"blocked");
  assert.match(blocked.note,/not available/);
  const retry = queueClaim({...ready,territory:blocked},[[0,4]]);
  assert.equal(retry.sync,"synced");
  assert.deepEqual(retry.territory.ranges,[[0,4]]);
});

test("an expired offline claim keeps the uploaded walk and ends the claim retry cycle", async () => {
  const queued = queueClaim({...draft,sync:"synced"},[[0,4]]);
  const result = await sendClaim(account(async()=>({
    error: {code:"PT410",message:"This map has closed."},
  })),queued);
  assert.equal(result.status,"expired");
  assert.equal(result.note,"This map has closed.");
  assert.equal(queued.sync,"synced");
  assert.throws(()=>queueClaim({...queued,territory:result},[[0,4]]),/already submitted/);
});

test("monthly estimates use one server tier, with no rounding up or stacking", () => {
  const tiers = [{min_m2:100,tokens:5,xp:25},{min_m2:1000,tokens:10,xp:50}];
  assert.equal(projection(tiers,0).progress,0);
  assert.equal(projection(tiers,99.99).current,undefined);
  assert.equal(projection(tiers,100).current,tiers[0]);
  assert.equal(projection(tiers,550).progress,0.5);
  assert.equal(projection(tiers,999.99).remaining,1);
  assert.equal(projection(tiers,1000).current,tiers[1]);
  assert.deepEqual(projection(tiers,10000000),{
    current:tiers[1],next:undefined,remaining:0,progress:1,
  });
});

test("the reset timer uses the server interval, rolls over at Manila midnight and never goes negative", () => {
  const month={server_now:"2026-12-31T23:59:58.500+08:00",reset_at:"2026-12-31T16:00:00Z"};
  assert.equal(monthName("2026-12-01"),"December 2026");
  assert.equal(countdown(183900),"2d 3h 5m");
  assert.equal(countdown(timeToReset(month,0)),"00:00:02");
  assert.equal(countdown(timeToReset(month,1499)),"00:00:01");
  assert.equal(timeToReset(month,1500),0);
  assert.equal(countdown(timeToReset(month,100000)),"Refreshing…");
});
