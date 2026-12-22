require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const { DatabaseSync } = require("node:sqlite");
const m = require("../src/activity/model.ts");
const db = new DatabaseSync(":memory:");
let failPoint = false;
const adapter = {
  execAsync: async (sql) => db.exec(sql),
  runAsync: async (sql, ...args) => {
    if (failPoint && sql.startsWith("INSERT INTO points"))
      throw new Error("Disk full");
    return db.prepare(sql).run(...args);
  },
  getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args),
  getFirstAsync: async (sql, ...args) => db.prepare(sql).get(...args) ?? null,
  withExclusiveTransactionAsync: async (fn) => {
    db.exec("BEGIN");
    try {
      await fn(adapter);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  },
};
const original = Module._load;
let executeTask, registered = false, options;
const platform = { OS: "android", Version: 34 };
const nativeLocation = {
  Accuracy: { BestForNavigation: 6 },
  ActivityType: { Fitness: 3 },
  requestBackgroundPermissionsAsync: async () => ({ granted: false }),
  getForegroundPermissionsAsync: async () => ({ granted: true }),
  hasServicesEnabledAsync: async () => true,
  startLocationUpdatesAsync: async (_, args) => {
    options = args;
    registered = true;
  },
  hasStartedLocationUpdatesAsync: async () => registered,
  stopLocationUpdatesAsync: async () => { registered = false; },
};
Module._load = function (name, ...args) {
  if (name === "expo-location") return nativeLocation;
  if (name === "react-native") return {
    AppState: { currentState: "background" },
    Platform: platform,
    PermissionsAndroid: {
      PERMISSIONS: { POST_NOTIFICATIONS: "notify" },
      check: async () => false,
      request: async () => "denied",
    },
  };
  if (name === "expo-task-manager") return {
    defineTask: (_, fn) => { executeTask = fn; },
    isAvailableAsync: async () => true,
  };
  return name === "expo-sqlite"
    ? { openDatabaseAsync: async () => adapter }
    : original.call(this, name, ...args);
};
const { localStore } = require("../src/activity/store.ts");
const tracking = require("../src/activity/location-task.ts");
Module._load = original;
test.after(() => db.close());

test("SQLite point/session commits are atomic and owner-scoped; queued drafts are retained", async () => {
  const a = m.createActivity("one", "alice", "walk", 100_000);
  await localStore.save(a);
  await assert.rejects(
    localStore.save(m.createActivity("two", "alice", "walk", 100_000)),
  );
  const accepted = m.addFix(
    a,
    { timestamp: 101_000, latitude: 0, longitude: 0, accuracy: 5 },
    101_000,
  );
  failPoint = true;
  await assert.rejects(localStore.save(accepted.activity, accepted.point));
  failPoint = false;
  assert.equal((await localStore.list("alice"))[0].pointCount, 0);
  assert.equal((await localStore.points("alice", "one")).length, 0);
  await localStore.save(accepted.activity, accepted.point);
  assert.equal((await localStore.points("alice", "one")).length, 1);
  assert.deepEqual(await localStore.list("bob"), []);
  assert.deepEqual(await localStore.points("bob", "one"), []);
  await localStore.discard("bob", "one");
  assert.equal((await localStore.list("alice")).length, 1);
  await localStore.save(m.finishActivity(accepted.activity, 120_000));
  await localStore.syncState("alice", "one", "queued", "Offline");
  await assert.rejects(localStore.discard("alice", "one"));
  assert.equal((await localStore.list("alice"))[0].syncError, "Offline");
  await localStore.syncState("alice", "one", "synced");
  assert.equal((await localStore.list("alice"))[0].sync, "synced");
  await localStore.save(m.createActivity("two", "alice", "run", 130_000));
  await localStore.discard("alice", "two");
  assert.equal((await localStore.list("alice")).length, 1);
  const stored = (await localStore.list("alice"))[0];
  const lateEvent = { id: "late", status: "no_response", respondedAt: null };
  await localStore.save({ ...stored, safetyEvents: [lateEvent] });
  await localStore.markUploaded("alice", "one", "[]");
  assert.equal((await localStore.list("alice"))[0].sync, "queued");
  await localStore.markUploaded("alice", "one", JSON.stringify([lateEvent]));
  assert.equal((await localStore.list("alice"))[0].sync, "synced");
});

function location(timestamp, latitude) {
  return { timestamp, coords: { latitude, longitude: 0, accuracy: 5 } };
}
const batch = (...locations) => executeTask({ data: { locations }, executionInfo: {} });
const tracked = (id, now = Date.now()) => ({
  ...m.createActivity(id, id, "walk", now), tracking: "background",
});

test("Android service records delayed GPS batches without a mounted screen or notification permission", async () => {
  assert.equal(await tracking.trackingMode(), "background");
  const now = Date.now();
  const activity = tracked("screen-off", now - 50000);
  await localStore.save(activity);
  await tracking.startTracking(activity);
  assert.equal(options.foregroundService.killServiceOnDestroy, false);
  assert.equal(options.pausesUpdatesAutomatically, false);
  assert.ok(options.foregroundService.notificationTitle.includes("walk"));
  await assert.rejects(localStore.save(tracked("other-user")));

  const first = location(now - 40000, 0);
  const second = location(now - 35000, 0.0001);
  await Promise.all([
    batch(second, first, first, { ...location(now - 32000, 0.0002), mocked: true }),
    batch(location(now - 3000, 0.01)),
  ]);
  await tracking.reconcileTracking(activity.userId);
  const [saved] = await localStore.list(activity.userId);
  assert.equal(saved.phase, "recording");
  assert.equal(saved.recordedInBackground, true);
  assert.equal(saved.pointCount, 3);
  assert.ok(saved.distanceM > 11 && saved.distanceM < 12);
  const route = await localStore.points(activity.userId, activity.id);
  assert.deepEqual(route.map(p => [p.sample, p.segment]), [[0, 0], [1, 0], [2, 1]]);
  const paused = await localStore.change(activity, a => ({
    activity: m.pauseActivity(a, Date.now(), "manual"),
  }));
  assert.equal(paused.activity.pointCount, 3);
  await tracking.stopTracking();
  await batch(location(Date.now(), 0.0101));
  assert.equal((await localStore.list(activity.userId))[0].phase, "paused");
  assert.equal(registered, false);
  const resumed = m.resumeActivity(paused.activity, Date.now());
  await localStore.save(resumed);
  await tracking.startTracking(resumed);
  await batch(location(now - 1000, 0.0101), location(Date.now(), 0.02));
  const finished = await localStore.change(activity, a => ({
    activity: m.finishActivity(a, Date.now()),
  }));
  await tracking.stopTracking();
  await batch(location(Date.now(), 0.0201));
  assert.equal(finished.activity.pointCount, 4);
  assert.equal(finished.activity.distanceM, saved.distanceM);
  assert.equal((await localStore.points(activity.userId, activity.id)).length, 4);
});

test("a lost task, a different owner, and the recording time limit stop GPS at the saved checkpoint", async () => {
  for (const reason of ["lost", "switch", "limit", "gps error", "discard"]) {
    const activity = tracked(reason, Date.now() - (reason === "limit" ? m.MAX_SESSION_MS : 10000));
    await localStore.save(activity);
    await tracking.startTracking(activity);
    if (reason === "lost") registered = false;
    if (reason === "discard") await localStore.discard(activity.userId, activity.id);
    if (reason === "gps error") await executeTask({ error: { message: "GPS" }, executionInfo: {} });
    else if (reason === "limit" || reason === "discard") await batch(location(Date.now(), 1));
    else await tracking.reconcileTracking(reason === "switch" ? "somebody-else" : activity.userId);
    const [saved] = await localStore.list(activity.userId);
    assert.equal(registered, false);
    if (reason === "discard") assert.equal(saved, undefined);
    else {
      assert.equal(saved.phase, "paused");
      assert.equal(saved.activeMs, 0);
      assert.equal(saved.pointCount, 0);
    }
  }
});

test("iOS falls back to screen-only tracking if Always permission is denied", async () => {
  platform.OS = "ios";
  try {
    assert.equal(await tracking.trackingMode(), "foreground");
  } finally {
    platform.OS = "android";
  }
});
