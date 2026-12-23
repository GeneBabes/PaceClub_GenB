require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const m = require("../src/activity/model.ts");
const { currentRate, gpsStatus, splitSeconds } = require("../src/activity/metrics.ts");

const origin = 100_000;
const at = seconds => origin + seconds * 1000;
function session(type = "walk", autoPause = true) {
  let activity = { ...m.createActivity("a", "owner", type, origin), autoPause };
  const points = [];
  return {
    get a() { return activity; },
    set a(value) { activity = value; },
    points,
    tick(seconds, metres, speed, accuracy = 5) {
      const fix = { latitude: metres / 6371000 * 180 / Math.PI, longitude: 0,
        timestamp: at(seconds), speed, accuracy };
      const next = m.addFix(activity, fix, at(seconds));
      activity = next.activity;
      if (next.point) points.push(next.point);
    },
  };
}

function stopped() {
  const r = session();
  r.tick(0, 0, 0);
  for (let t = 3; t <= 18; t += 3) r.tick(t, t % 2 ? 5 : -4, 0);
  return r;
}

test("stationary GPS stays fresh, suppresses drift and resumes on two moving samples", () => {
  const r = stopped();
  assert.equal(r.a.distanceM, 0);
  assert.equal(r.a.autoPaused, true);
  assert.equal(r.a.phase, "recording");
  assert.equal(m.activeMs(r.a, at(30)), 18000);
  assert.equal(gpsStatus(r.a, at(30)).bars, 3);
  r.tick(21, 30, 2);
  r.tick(24, 1, 0);
  assert.equal(r.a.autoPaused, true);
  r.tick(27, 8, 1.5);
  r.a = JSON.parse(JSON.stringify(r.a));
  r.tick(30, 12, 1.5);
  assert.equal(r.a.autoPaused, false);
  assert.equal(r.a.distanceM, 0);
  assert.equal(r.a.segment, 1);
  r.tick(33, 17, 1.5);
  assert.ok(Math.abs(r.a.distanceM - 5) < 0.01);
  assert.equal(m.finishActivity(r.a, at(36)).activeMs, 24000);
});

test("manual pause, recovery and disabling auto-pause respect the frozen clock", () => {
  const r = stopped();
  const paused = m.pauseActivity(r.a, at(28), "manual");
  assert.equal(paused.phase, "paused");
  assert.equal(paused.autoPaused, false);
  assert.equal(m.activeMs(m.resumeActivity(paused, at(38)), at(45)), 25000);
  assert.equal(m.recoverActivity(r.a).activeMs, 18000);
  assert.equal(m.finishActivity(r.a, at(45)).activeMs, 18000);
  r.a = m.setAutoPause(r.a, false, at(35));
  r.tick(36, 400, 2);
  assert.equal(r.a.distanceM, 0);
  assert.equal(m.activeMs(r.a, at(44)), 27000);
});

test("missing GPS, weak fixes, disabled auto-pause and slow forward progress never assume a stop", () => {
  for (const mode of ["missing", "weak", "disabled", "moving"]) {
    const r = session("walk", mode !== "disabled");
    r.tick(0, 0);
    for (let time = 3; time <= 60; time += 3) {
      if (mode === "missing" && time % 12) continue;
      r.tick(time, mode === "moving" ? time * 0.6 : 0, null, mode === "weak" ? 28 : 5);
    }
    assert.ok(!r.a.autoPaused);
    assert.equal(m.activeMs(r.a, at(60)), 60000);
    assert.equal(gpsStatus(r.a, at(81)).bars, 0);
  }
});

test("kilometre crossing times interpolate across points and exclude a manual stop", () => {
  const r = session("run");
  for (let t = 0; t <= 255; t += 5) r.tick(t, t * 4.1, 4.1);
  r.a = m.resumeActivity(m.pauseActivity(r.a, at(255), "manual"), at(365));
  for (let t = 0; t <= 260; t += 5) r.tick(t + 365, 2000 + t * 4.1, 4.1);
  assert.equal(r.a.splitTimesMs.length, 2);
  for (let i = 0; i < 2; i++)
    assert.ok(Math.abs(splitSeconds(r.a.splitTimesMs, i) - 1000 / 4.1) < 0.002);
  assert.equal(currentRate(r.a, r.points, at(625)), "4:04");
  assert.equal(currentRate(r.a, r.points, at(636)), "—");
  r.tick(655, 4000, 4);
  assert.equal(currentRate(r.a, r.points, at(655)), "—");
  assert.equal(r.a.splitTimesMs.length, 2);
});

test("current ride speed uses only the latest 30 seconds and clears on a GPS jump", () => {
  const r = session("ride");
  r.tick(0, 0, 10);
  r.tick(10, 100, 10);
  for (let t = 5; t <= 30; t += 5) r.tick(10 + t, 100 + 5 * t, 5);
  assert.equal(currentRate(r.a, r.points, at(40)), "18.0");
  r.tick(42, 5000, 5);
  assert.equal(gpsStatus(r.a, at(42)).bars, 0);
  assert.equal(currentRate(r.a, r.points, at(42)), "—");
});

test("a slow walk resumes with frequent fixes even without native speed data", () => {
  const r = stopped();
  for (let t = 19; t <= 32; t++) r.tick(t, (t - 18) * 0.8, null);
  assert.equal(r.a.autoPaused, false);
  assert.equal(r.a.segment, 1);
});

test("three hours of walking with two stops and repeated recovery from stored state", () => {
  const r = session();
  let position = 0;
  r.tick(0, position, 1.4);
  for (let t = 3; t <= 10800; t += 3) {
    const walking = !(t > 1500 && t <= 1620 || t > 5100 && t <= 5280);
    if (walking) position += 4.2;
    r.tick(t, position, walking ? 1.4 : 0);
    if (t % 300 === 0) r.a = JSON.parse(JSON.stringify(r.a));
  }
  const done = m.finishActivity(r.a, at(10800));
  assert.equal(done.autoPauseCount, 2);
  assert.equal(done.splitTimesMs.length, 14);
  assert.ok(done.splitTimesMs.every((ms, i, all) => ms > (all[i - 1] ?? 0)));
  assert.ok(Math.abs(done.distanceM - position) < 30);
  assert.equal(done.activeMs, (10800 - 300 + 2 * (18 - 9)) * 1000);
  assert.equal(done.pointCount, r.points.length);
  assert.equal(m.submissionProblem(done), "");
});
