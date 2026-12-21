const test = require("node:test");
const assert = require("node:assert/strict");
require("./register.cjs");
const { weeklySeries, recentDistances } = require("../src/full/chart-data.ts");

test("weekly chart starts a new week on Monday in Manila and includes empty weeks", () => {
  const boundary = Date.parse("2026-12-20T16:00:00Z");
  assert.equal(weeklySeries([], boundary - 1).at(-1).date, "2026-12-14");
  const weeks = weeklySeries([], boundary);
  assert.equal(weeks.length, 12);
  assert.equal(weeks[0].date, "2026-10-05");
  assert.equal(weeks.at(-1).date, "2026-12-21");
  assert.ok(weeks.every(w => !w.sessions && !w.minutes && !w.distance));
});

test("charts combine activities by week, sort dates, and keep recent totals separate", () => {
  const rows = [
    { week_start: "2026-12-21", distance_km: "1.25", active_minutes: 10, activities: 1 },
    { week_start: "2026-12-07", distance_km: 5, active_minutes: 60, activities: 1 },
    { week_start: "2026-12-21", distance_km: 2, active_minutes: 15, activities: 2 },
  ];
  const weeks = weeklySeries(rows, Date.parse("2026-12-22T00:00:00Z"));
  assert.deepEqual(weeks.slice(-3).map(w => w.sessions), [1, 0, 3]);
  assert.equal(weeks.at(-1).minutes, 25);
  assert.deepEqual(recentDistances(rows).map(p => p.value), [5, 3.25]);
  assert.deepEqual(recentDistances([]), []);
});
