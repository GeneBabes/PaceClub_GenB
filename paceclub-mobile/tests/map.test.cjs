require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { routeGeometry } = require("../src/activity/route.ts");

test("live follow centres on the latest fix, pan offsets it, and fit restores all segments", () => {
  const points = [
    { latitude: 10, longitude: 120, segment: 0 },
    { latitude: 10.000001, longitude: 120, segment: 0 },
    { latitude: 10.000002, longitude: 120, segment: 0 },
    { latitude: 10.05, longitude: 120, segment: 1 },
  ];
  const follow = { zoom: 0, x: 0, y: 0, focus: points[3] };
  const live = routeGeometry(points, 340, 280, [], follow);
  assert.ok(Math.abs(live.last.x - 170) <= 0.5);
  assert.ok(Math.abs(live.last.y - 140) <= 0.5);
  const pan = routeGeometry(points, 340, 280, [], { ...follow, x: 24 });
  assert.equal(pan.last.x, live.last.x + 24);
  const fit = routeGeometry(points, 340, 280);
  assert.ok(fit.zoom < live.zoom && fit.first.y < 280 && fit.last.y > 0);
  assert.equal(fit.paths.length, 2);
  assert.equal(fit.paths[0].split(" L").length, 2);
});

test("routes, polygon holes and street tiles share the same projection", () => {
  const outer = [[0,0],[0.001,0],[0,0.001],[0,0]];
  const hole = outer.map(([x,y]) => [x/4 + 0.0001, y/4 + 0.0001]);
  const areas = [{ type: "MultiPolygon", coordinates: [[outer, hole]] }];
  const points = [{ longitude: 0, latitude: 0, segment: 0 }];
  const map = routeGeometry(points, 320, 280, areas);
  assert.equal(map.outlines[0].split(" Z").length, 3);
  assert.ok(map.outlines[0].startsWith(map.paths[0]));
  assert.equal(map.last, null);
  assert.ok(map.labels[0].x > map.first.x && map.labels[0].y < map.first.y);
  assert.ok(map.tiles.some(t => t.left === map.first.x && t.top === map.first.y));
  const moved = routeGeometry(points, 320, 280, areas, { zoom: 1, x: 30, y: -10 });
  assert.equal(moved.zoom, map.zoom + 1);
  assert.equal(moved.first.x, map.first.x + 30);
  assert.equal(moved.first.y, map.first.y - 10);
  assert.ok(routeGeometry([], 320, 280, areas).outlines[0].includes("M"));
});
