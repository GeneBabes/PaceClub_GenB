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
const files = new Map();
class TestFile {
  constructor(...parts) { this.uri = parts.join("/"); }
  get extension() { return this.uri.slice(this.uri.lastIndexOf(".")); }
  get size() { return files.get(this.uri); }
  get exists() { return files.has(this.uri); }
  async copy(to) { files.set(to.uri, this.size); }
  delete() { files.delete(this.uri); }
}
let executeTask, registered = false, options;
const platform = { OS: "android", Version: 34 };
const nativeLocation = {
  Accuracy: { Highest: 5 },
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
  if (name === "expo-crypto") return require("node:crypto");
  if (name === "expo-file-system") return { File: TestFile, Paths: { document: "documents" } };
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
const { saveActivityDetails, savedPhoto, removeSavedPhoto } = require("../src/activity/details.ts");
Module._load = original;
test.after(() => db.close());

test("opted-in loops survive an offline upload, reread and private edits without crossing accounts", async () => {
  const { queueClaim } = require("../src/activity/claims.ts");
  const a = {
    ...m.finishActivity(m.createActivity("loops", "walker", "run", 10000), 90000),
    activeMs: 80000, pointCount: 9, distanceM: 320,
  };
  await localStore.save(a);
  await localStore.change(a, saved => ({ activity: queueClaim(saved, [[4, 8]]) }));
  await localStore.syncState(a.userId, a.id, "queued", "offline");
  await saveActivityDetails(a, { title: "Private", description: "" });
  assert.equal(await localStore.change({ id: a.id, userId: "other" }, () => assert.fail()), null);
  await localStore.markUploaded(a.userId, a.id, "[]");
  const [saved] = await localStore.list(a.userId);
  assert.equal(saved.sync, "synced");
  assert.equal(saved.details.title, "Private");
  assert.deepEqual(saved.territory, { status: "queued", ranges: [[4, 8]] });
});

test("private details persist across edits, gallery cache eviction, and upload status changes", async () => {
  const a = m.finishActivity(m.createActivity("journal", "owner", "walk", 100000), 110000);
  await localStore.save(a);
  const photo = { uri: "cache/picked.jpg", mime: "image/jpeg", extension: "jpg" };
  files.set(photo.uri, 100);
  const draft = { title: "  First lap ", description: "  My notes ", photo };
  const first = await saveActivityDetails(a, draft);
  files.delete(photo.uri);
  const [restored] = await localStore.list(a.userId);
  assert.equal(restored.details.title, "First lap");
  assert.equal(restored.details.description, "My notes");
  assert.equal(restored.details.photoName, first.details.photoName);
  assert.equal(savedPhoto(restored.details.photoName).mime, photo.mime);
  assert.equal(restored.sync, "draft");
  await localStore.syncState(a.userId, a.id, "queued");
  const updated = await saveActivityDetails(a, { title: "Updated", description: "" });
  assert.equal(updated.sync, "queued");
  assert.equal(updated.details.photoName, first.details.photoName);
  await localStore.markUploaded(a.userId, a.id, "[]");
  const cleared = await saveActivityDetails(a, { title: "Private", description: "", photo: null });
  assert.equal(cleared.sync, "synced");
  assert.equal(savedPhoto(first.details.photoName), null);
  assert.equal(files.size, 0);
});

test("photo replacement, rollback and discard touch only the app copy for the right owner", async () => {
  const live = m.createActivity("pic", "photographer", "ride", 100000);
  await localStore.save(live);
  const photo = { uri: "cache/picked.webp", mime: "image/webp", extension: "webp" };
  const draft = { title: "Ride", description: "", photo };
  files.set(photo.uri, 80);
  await assert.rejects(saveActivityDetails(live, draft), /Finish/);
  assert.equal(files.size, 1);
  await localStore.save(m.finishActivity(live, 200000));
  const first = await saveActivityDetails(live, draft);
  await assert.rejects(saveActivityDetails({ ...live, userId: "bob" }, draft), /not found/);
  files.set(photo.uri, 6 * 1024 * 1024);
  await assert.rejects(saveActivityDetails(live, draft), /5 MiB/);
  assert.ok(savedPhoto(first.details.photoName));
  files.set(photo.uri, 99);
  const second = await saveActivityDetails(live, draft);
  assert.equal(savedPhoto(first.details.photoName), null);
  assert.equal(files.size, 2);
  assert.equal(await localStore.discard("bob", live.id), undefined);
  assert.ok(savedPhoto(second.details.photoName));
  const removed = await localStore.discard(live.userId, live.id);
  removeSavedPhoto(removed.details.photoName);
  removeSavedPhoto("../cache/picked.webp");
  assert.deepEqual([...files.keys()], [photo.uri]);
  files.clear();
});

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
  assert.equal(options.accuracy, nativeLocation.Accuracy.Highest);
  assert.equal(options.timeInterval, 3000);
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

test("screen-off stops and restarts survive a delayed batch and a SQLite reload", async () => {
  const start = Date.now() - 60000;
  const activity = { ...tracked("auto", start), autoPause: true };
  await localStore.save(activity);
  await tracking.startTracking(activity);
  const sample = (t, lat, speed) => {
    const p = location(start + t * 1000, lat);
    p.coords.speed = speed;
    return p;
  };
  await batch(...Array.from({ length: 11 }, (_, i) => sample(i * 3, 0, 0)).reverse());
  await tracking.reconcileTracking(activity.userId);
  const [stopped] = await localStore.list(activity.userId);
  assert.equal(stopped.autoPaused, true);
  assert.equal(stopped.activeMs, 18000);
  assert.equal(registered, true);
  await batch(sample(40, 0.0001, 2), sample(43, 0.00015, 2), sample(46, 0.0002, 2));
  const [moving] = await localStore.list(activity.userId);
  assert.equal(moving.autoPaused, false);
  assert.equal(moving.activeSince, start + 43000);
  assert.ok(moving.distanceM > 5 && moving.distanceM < 6);
  assert.deepEqual((await localStore.points(activity.userId, activity.id)).map(p => p.segment), [0,1,1]);
  await localStore.save(m.finishActivity(moving, Date.now()));
  await tracking.stopTracking();
});

test("cold background recovery requires a continuous batch across a long gap", async () => {
  for (const covered of [false, true]) {
    const start = Date.now() - 120000;
    const a = tracked("cold-" + covered, start);
    await localStore.save(a);
    registered = true;
    const fixes = Array.from({ length: 24 }, (_, i) =>
      location(start + (i + 1) * 5000, i * 0.00008));
    await batch(...(covered ? fixes : fixes.slice(-3)));
    const [saved] = await localStore.list(a.userId);
    assert.equal(saved.phase, covered ? "recording" : "paused");
    assert.equal(saved.pointCount, covered ? 24 : 0);
    assert.equal(registered, covered);
    await localStore.save(m.finishActivity(saved, Date.now()));
    await tracking.stopTracking();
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
