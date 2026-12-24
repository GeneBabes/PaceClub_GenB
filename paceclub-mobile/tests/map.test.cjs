require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { routeGeometry } = require("../src/activity/route.ts");
const { mapGesture, homeCamera } = require("../src/activity/map-gesture.ts");
const touch = (locationX,locationY) => ({locationX,locationY});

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

test("pinching keeps an off-centre point under the moving midpoint and uses integer tile URLs", () => {
  const points = [{longitude:120,latitude:16,segment:0}];
  const start = {zoom:0,x:60,y:-20};
  const before = routeGeometry(points,320,280,[],start);
  const pinch = mapGesture(start,before.fit,320,280,[touch(170,120),touch(270,120)]);
  const camera = pinch.move([touch(155,130),touch(305,130)]);
  const after = routeGeometry(points,320,280,[],camera);
  assert.ok(Math.abs(camera.zoom - Math.log2(1.5)) < 1e-9);
  assert.ok(Math.abs(after.first.x - 230)<0.001 && Math.abs(after.first.y - 130)<0.001);
  assert.ok(after.tiles.every(t => /\.org\/18\/\d+\/\d+\.png$/.test(t.uri)));
  assert.ok(Math.abs(after.tileSize-192)<1e-6);
  const out = pinch.move([touch(195,120),touch(245,120)]);
  assert.equal(out.zoom,-1);
  assert.equal(out.x,60);
  assert.equal(pinch.isTap(),false);
});

test("a tap, a drag, a pinch and a return to one finger do not jump or select land by accident", () => {
  const g = mapGesture(homeCamera,18,320,280,[touch(20,30)]);
  assert.deepEqual(g.move([touch(22,31)]),homeCamera);
  assert.equal(g.isTap(),true);
  const drag = g.move([touch(50,60)]);
  assert.deepEqual(drag,{zoom:0,x:30,y:30});
  assert.deepEqual(g.move([touch(50,60),touch(80,60)]),drag);
  const zoomed = g.move([touch(50,60),touch(220,60)]);
  assert.equal(zoomed.zoom,1);
  assert.deepEqual(g.move([touch(50,60)]),zoomed);
  assert.equal(g.move([touch(50,85)]).y,zoomed.y+25);
  assert.equal(g.isTap(),false);
  const low = mapGesture(homeCamera,1,320,280,[touch(0,140),touch(320,140)]);
  assert.equal(low.move([touch(160,140),touch(160,140)]).zoom,-1);
});

test("land taps respect polygon holes after a fractional pinch", () => {
  const ring = n => [[-n,-n],[n,-n],[n,n],[-n,n],[-n,-n]];
  const areas = [{type:"Polygon",coordinates:[ring(.001),ring(.0002)]}];
  const camera={zoom:.37,x:13,y:18};
  const map=routeGeometry([],320,280,areas,camera);
  assert.equal(map.areaAt(173,158),-1);
  assert.equal(map.areaAt(228,158),0);
  assert.equal(map.areaAt(5,5),-1);
});
