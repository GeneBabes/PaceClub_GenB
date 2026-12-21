require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { routeGeometry } = require("../src/activity/route.ts");

test("routes, polygon holes and street tiles share the same projection", () => {
  const outer = [[0,0],[0.001,0],[0,0.001],[0,0]];
  const hole = outer.map(([x,y]) => [x/4 + 0.0001, y/4 + 0.0001]);
  const areas = [{ type: "MultiPolygon", coordinates: [[outer, hole]] }];
  const points = [{ longitude: 0, latitude: 0, segment: 0 }];
  const map = routeGeometry(points, 320, 280, areas);
  assert.equal(map.outlines[0].split(" Z").length, 3);
  assert.ok(map.outlines[0].startsWith(map.paths[0]));
  assert.equal(map.last, null);
  assert.ok(map.tiles.some(t => t.left === map.first.x && t.top === map.first.y));
  const moved = routeGeometry(points, 320, 280, areas, { zoom: 1, x: 30, y: -10 });
  assert.equal(moved.zoom, map.zoom + 1);
  assert.equal(moved.first.x, map.first.x + 30);
  assert.equal(moved.first.y, map.first.y - 10);
  assert.ok(routeGeometry([], 320, 280, areas).outlines[0].includes("M"));
});
