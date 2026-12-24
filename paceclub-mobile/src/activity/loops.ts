import { distanceBetween, MAX_GAP_MS, type ActivityType, type Point } from "./model";
import type { Geometry } from "../full/types";

// Only these inclusive sample numbers leave the phone with an opt-in claim.
// The server constructs the boundary independently from its verified samples.
export type LoopRange = [number, number];
export type TrailLoop = {
  range: LoopRange;
  area: number;
  gap: number;
  shape: Geometry;
};
export const CLOSE_METRES = 15;
export const MIN_AREA = 100;
const cell = 32;
const metres = Math.PI * 6371000 / 180;
type XY = { x: number; y: number };
const cross = (a: XY, b: XY) => a.x * b.y - a.y * b.x;
const delta = (a: XY, b: XY) => ({ x: a.x - b.x, y: a.y - b.y });
const length = (v: XY) => Math.hypot(v.x, v.y);
const valid = (p: Point) => Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 90 &&
  Number.isFinite(p.longitude) && Math.abs(p.longitude) <= 180 &&
  Number.isFinite(p.timestamp) && Number.isFinite(p.accuracy) && p.accuracy >= 0 && p.accuracy <= 15;
const wrap = (lon: number) => ((lon + 540) % 360) - 180;

// A long GPS step can cross a trail even with neither endpoint close to it.
// Cut BOTH edges at their intersection. Otherwise snap only the short gap
// from the newest point to its nearest position on the earlier edge.
function reconnect(a: XY, b: XY, c: XY, d: XY) {
  const u = delta(b, a), v = delta(d, c), w = delta(c, a);
  const denom = cross(u, v);
  if (Math.abs(denom) > 1e-9) {
    const t = cross(w, v) / denom, s = cross(w, u) / denom;
    if (t >= -1e-9 && t <= 1 + 1e-9 && s > 1e-9 && s <= 1 + 1e-9)
      return { t: Math.min(1, Math.max(0, t)), gap: 0, cut: true };
  }
  const dd = delta(d, a);
  const t = Math.max(0, Math.min(1, (dd.x * u.x + dd.y * u.y) / (u.x * u.x + u.y * u.y || 1)));
  return { t, gap: Math.hypot(dd.x - t * u.x, dd.y - t * u.y), cut: false };
}

function cells(a: XY, b: XY, pad: number, visit: (key: string) => void) {
  for (let x = Math.floor((Math.min(a.x, b.x) - pad) / cell); x <= Math.floor((Math.max(a.x, b.x) + pad) / cell); x++)
    for (let y = Math.floor((Math.min(a.y, b.y) - pad) / cell); y <= Math.floor((Math.max(a.y, b.y) + pad) / cell); y++)
      visit(x + ":" + y);
}

// Incremental, so a new fix need only check nearby edges. A foreground
// restore simply replays the ordered SQLite checkpoints through this tracker.
export function loopTracker(type: ActivityType) {
  const edges = new Map<string, number[]>();
  // Each vertex remembers the real sample that starts its outgoing edge.
  // A crossing is a virtual vertex. Removing the closed detour preserves
  // the stem of the route for the second lobe of a figure eight.
  type Vertex = XY & { sample: number; lon: number; lat: number; sum: number; distance: number };
  const path: Vertex[] = [];
  // Keep an index of the original edges too. After leaving a closed
  // loop, a later excursion can rejoin a different side of that loop.
  const history: (XY & { fix: Point })[] = [];
  const visited = new Map<string, number[]>();
  let away = false;
  let found: TrailLoop[] = [];
  let previous: Point | undefined, origin: Point, sx = 0;
  let near: { n: number; gap: number; along: number; area: number } | undefined;
  let floor = 0;
  function reset(p: Point) {
    path.length = 0;
    edges.clear();
    history.length = 0;
    visited.clear();
    away = false;
    near = undefined;
    floor = 0;
    origin = p;
    sx = metres * Math.max(0.00001, Math.cos(p.latitude * Math.PI / 180));
  }
  function push({ x, y }: XY, sample: number, lon: number, lat: number) {
    const v = { x, y };
    const i = path.length - 1;
    const a = path[i];
    const b = { ...v, sample, lon, lat, sum: a ? a.sum + cross(a, v) : 0,
      distance: a ? a.distance + length(delta(v, a)) : 0 };
    if (a) cells(a, b, 0, key => {
      const list = edges.get(key);
      if (list) list.push(i);
      else edges.set(key, [i]);
    });
    path.push(b);
  }
  function trim(i: number) {
    for (let j = path.length - 2; j >= i; j--) cells(path[j], path[j+1], 0, key => {
      const list = edges.get(key)!;
      list.pop();
      if (!list.length) edges.delete(key);
    });
    path.length = i + 1;
  }
  function append(point: Point) {
    if (type === "ride") return;
    const prev = previous;
    if (!valid(point)) { previous = undefined; return; }
    previous = point;
    const ms = point.timestamp - (prev?.timestamp ?? 0);
    if (!prev || point.segment !== prev.segment || point.sample !== prev.sample + 1 ||
        ms < 10 || ms > MAX_GAP_MS || distanceBetween(point, prev) > ms / 1000 * (type === "walk" ? 7 : 12)) {
      reset(point);
    }
    const d = { x: wrap(point.longitude - origin.longitude) * sx, y: (point.latitude - origin.latitude) * metres };
    const raw = history.length;
    history.push({ ...d, fix: point });
    if (raw) cells(history[raw-1], d, 0, key => {
      const list = visited.get(key);
      if (list) list.push(raw - 1);
      else visited.set(key, [raw - 1]);
    });
    const addFix = () => push(d, point.sample, point.longitude, point.latitude);
    if (!path.length) return addFix();
    let n = path.length;
    const c = path[n - 1];
    const distance = c.distance + length(delta(d, c));
    const nearby = new Set<number>();
    cells(c, d, CLOSE_METRES, key => {
      for (const i of edges.get(key) ?? []) if (i >= floor && i <= n - 3) nearby.add(i);
    });
    const last = found.at(-1);
    let revisit = -1;
    if (last && last.range[1] >= history[0].fix.sample) {
      let closest = Infinity;
      cells(c, d, CLOSE_METRES, key => {
        const list = visited.get(key) ?? [];
        for (let j = list.length - 1; j >= 0; --j) {
          const i = list[j];
          if (history[i].fix.sample >= last.range[1]) continue;
          const { gap } = reconnect(history[i], history[i+1], c, d);
          if (gap < closest || (gap === closest && i > revisit)) {
            closest = gap;
            revisit = i;
          }
          if (!closest || (!away && closest <= CLOSE_METRES)) break;
        }
      });
      if (closest > CLOSE_METRES) { away = true; revisit = -1; }
      else if (!away || raw - revisit < 3) revisit = -1;
    }
    let best: { i: number; t: number; join: XY; gap: number; cut: boolean; area: number; improve: boolean } | undefined;
    for (const i of nearby) {
      const a = path[i], b = path[i + 1];
      const { t, gap, cut } = reconnect(a, b, c, d);
      if (gap > CLOSE_METRES) continue;
      const join = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
      const along = a.distance + length(delta(join, a));
      // A sharp turn can pass within 15 m of the incoming street without
      // actually looping. The inferred gap can be at most 1/5 of the ring.
      if (4 * gap > distance - along) continue;
      const closing = cut ? cross(c, join) : cross(c, d) + cross(d, join);
      const area = Math.abs(cross(join, b) + c.sum - b.sum + closing) / 2;
      const improve = !!near && i < near.n - 1;
      if (near && improve) {
        // On a narrow return leg the first near miss closes only the tip.
        // Advance the provisional join back along the outgoing trail as the
        // enclosed area grows, even if the two sides drift apart slightly.
        // Bound each step, not the entire length of the return leg.
        const advance = near.along - along;
        const moved = distance - path[near.n].distance;
        // A bend can briefly widen beyond 15 m. At the next valid join,
        // comparable progress on both sides still describes one return.
        const extendsReturn = advance > 0.1 && area > near.area &&
          advance <= 1.5 * moved + CLOSE_METRES && moved <= 1.5 * advance + CLOSE_METRES;
        const closer = moved <= 32 && Math.abs(advance) <= 40 && gap < near.gap - 0.01;
        if (!extendsReturn && !closer) continue;
      }
      if (area < MIN_AREA && (!cut || improve)) continue;
      if (!best || gap < best.gap || (gap === best.gap && i > best.i))
        best = { i, t, join, gap, area, cut, improve };
    }
    if (!best && revisit >= 0) {
      const a = history[revisit], b = history[revisit+1];
      const { t, gap, cut } = reconnect(a, b, c, d);
      const join = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
      let sum = cross(join, b) + (cut ? cross(c, join) : cross(c, d) + cross(d, join));
      let walked = length(delta(join,b)) + length(delta(c,d));
      for (let j = revisit+1; j < raw-1; j++) {
        sum += cross(history[j], history[j+1]);
        walked += length(delta(history[j],history[j+1]));
      }
      const area = Math.abs(sum) / 2;
      if (area >= MIN_AREA && 4 * gap <= walked) {
        // Rebuild only the connecting arc. Normal fixes stay incremental.
        edges.clear();
        path.length = floor = 0;
        near = undefined;
        for (let j = revisit; j < raw; j++) {
          const v = history[j];
          push(v, v.fix.sample, v.fix.longitude, v.fix.latitude);
        }
        n = path.length;
        best = { i: 0, t, join, gap, cut, area, improve: false };
      }
    }
    if (best) {
      const { i, t, join, gap, area, cut, improve } = best;
      const a = path[i], b = path[i + 1];
      const lon = wrap(a.lon + t * wrap(b.lon - a.lon)), lat = a.lat + t * (b.lat - a.lat);
      if (area >= MIN_AREA) {
        away = false;
        const ring = [[lon,lat], ...path.slice(i+1).map(v => [v.lon,v.lat])];
        if (!cut) ring.push([point.longitude,point.latitude]);
        ring.push([lon,lat]);
        const loop: TrailLoop = { range: [a.sample, point.sample], area, gap, shape: { type: "Polygon", coordinates: [ring] } };
        found = [...(improve ? found.slice(0, -1) : found), loop];
      }
      if (near && !improve) floor = near.n - 1;
      near = cut ? undefined : { n, gap, area, along: a.distance + length(delta(join, a)) };
      if (cut) {
        // Even a sub-minimum lap is removed. A second tiny lap must
        // never add its area to the first and pass the minimum.
        trim(i);
        const atEnd = length(delta(d, join)) < 0.0001;
        const next = atEnd ? point.sample : point.sample - 1;
        if (length(delta(a, join)) < 0.0001) a.sample = next;
        else push(join, next, lon, lat);
        if (atEnd) return;
      }
    }
    addFix();
  }
  return { append, loops: () => found };
}

export function detectLoops(type: ActivityType, points: Point[]) {
  const tracker = loopTracker(type);
  for (const p of points) tracker.append(p);
  return tracker.loops();
}

export function landSize(area: number) {
  return area >= 1000000 ? (area / 1000000).toFixed(2) + " km²" : Math.round(area).toLocaleString() + " m²";
}
