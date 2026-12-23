require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createActivity, finishActivity } = require("../src/activity/model.ts");
const { bestSplit, summarySplits, localRecords, postCaption, activityTitle } =
  require("../src/activity/summary.ts");

function finish(id = "new", start = 2000000) {
  return {
    ...finishActivity(createActivity(id, "owner", "run", start), start + 900000),
    activeMs: 840000, distanceM: 2250, pointCount: 180, splitTimesMs: [390000, 750000],
  };
}

test("full and partial splits use active time, with only full kilometres eligible for best split", () => {
  assert.deepEqual(summarySplits(finish()), [
    { metres: 1000, seconds: 390, active: 390 },
    { metres: 1000, seconds: 360, active: 750 },
    { metres: 250, seconds: 90, active: 840 },
  ]);
  assert.deepEqual(bestSplit(finish()), { km: 2, seconds: 360 });
  const short = { ...finish(), distanceM: 110, activeMs: 30000, splitTimesMs: [] };
  assert.deepEqual(summarySplits(short), [{ metres: 110, seconds: 30, active: 30 }]);
  assert.equal(bestSplit(short), undefined);
  assert.equal(summarySplits({ ...finish(), distanceM: 2000 }).length, 2);
  assert.deepEqual(summarySplits({ ...finish(), splitTimesMs: undefined }), []);
});

test("local records compare earlier valid recordings by the same owner and activity type", () => {
  const now = finish();
  const previous = { ...finish("prior", 10000), distanceM: 1500, splitTimesMs: [400000] };
  const faster = { ...previous, splitTimesMs: [240000], distanceM: 3000 };
  const excluded = [
    { ...faster, userId: "other" }, { ...faster, type: "ride" },
    { ...faster, startedAt: now.startedAt + 1 }, { ...faster, phase: "paused" },
    { ...faster, pointCount: 1 },
  ];
  assert.deepEqual(localRecords(now, excluded), []);
  assert.deepEqual(localRecords(now, [previous, ...excluded]), ["Longest run", "Fastest kilometre"]);
  assert.deepEqual(localRecords(now, [faster]), []);
  assert.deepEqual(localRecords(now, [{ ...previous, splitTimesMs: [360000] }]), ["Longest run"]);
  assert.deepEqual(localRecords({ ...now, phase: "recording" }, [previous]), []);
});

test("a caption copies only the chosen text, never GPS points, paths or account information", () => {
  const a = { ...finish(), details: { title: "Park run", description: "First lap", photoName: "photo.jpg" } };
  assert.equal(activityTitle(a), "Park run");
  assert.equal(postCaption(a), "Park run\n\nFirst lap");
  assert.match(activityTitle(finish()), / run$/);
});
