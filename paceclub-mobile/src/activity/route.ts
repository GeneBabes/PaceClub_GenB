import type { Point } from "./model";
import type { Geometry } from "../full/types";

type Sample = Pick<Point, "latitude" | "longitude" | "segment">;
type Camera = { zoom: number; x: number; y: number; focus?: Sample };
export function routeGeometry(
  points: Sample[], width = 320, height = 220, areas: Geometry[] = [],
  camera: Camera = { zoom: 0, x: 0, y: 0 },
) {
  const rings = areas.map(g => g.type === "Polygon"
    ? g.coordinates as number[][][] : (g.coordinates as number[][][][]).flat());
  // Web Mercator in world units, wrapping around the first point at the date line.
  const origin = points[0]?.longitude ?? rings[0]?.[0]?.[0]?.[0] ?? 0;
  function project(lon: number, lat: number) {
    const angle = Math.max(-85.05112878, Math.min(85.05112878, lat)) * Math.PI / 180;
    return {
      x: (origin + ((lon - origin + 540) % 360)) / 360,
      y: (1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2,
    };
  }
  const route = points.map(p => project(p.longitude, p.latitude));
  const polygons = rings.map(area => area.map(ring => ring.map(([x,y]) => project(x,y))));
  const bounds = camera.focus ? [project(camera.focus.longitude, camera.focus.latitude)]
    : route.length ? route : polygons[0]?.flat() ?? [];
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const p of bounds) {
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    top = Math.min(top, p.y);
    bottom = Math.max(bottom, p.y);
  }
  if (!bounds.length) left = top = right = bottom = 0.5;
  const fit = Math.min(route.length ? 17 : 18, Math.floor(Math.log2(Math.min(
    (width - 48) / (right - left), (height - 48) / (bottom - top),
  ) / 256)));
  const zoom = Math.max(0, Math.min(19, fit + camera.zoom));
  const count = 2 ** zoom, size = 256 * count;
  const x0 = Math.round((left + right) * size / 2 - width / 2 - camera.x);
  const y0 = Math.round((top + bottom) * size / 2 - height / 2 - camera.y);
  const screen = (p: {x: number; y: number}) => ({ x: p.x * size - x0, y: p.y * size - y0 });
  const pair = (p: ReturnType<typeof screen>) => p.x.toFixed(1) + "," + p.y.toFixed(1);
  const outlines = polygons.map(area => area.filter(r => r.length).map(r =>
    "M" + r.map(p => pair(screen(p))).join(" L") + " Z").join(" "));
  const labels = polygons.map(area => {
    const ring = area[0] ?? [];
    if (ring.length < 4) return null;
    const centre = { x: 0, y: 0 };
    for (let i = 0; i < ring.length - 1; i++) {
      centre.x += ring[i].x;
      centre.y += ring[i].y;
    }
    return screen({ x: centre.x / (ring.length - 1), y: centre.y / (ring.length - 1) });
  });
  const paths: string[] = [];
  let visible: ReturnType<typeof screen> | undefined;
  route.forEach((p,i) => {
    const xy = screen(p);
    const start = !i || points[i].segment !== points[i-1].segment;
    const end = points[i].segment !== points[i+1]?.segment;
    // Keep segment endpoints but avoid sending thousands of subpixel
    // vertices over the native SVG boundary on a long route.
    if (!start && !end && visible &&
        Math.abs(visible.x - xy.x) < 1 && Math.abs(visible.y - xy.y) < 1) return;
    if (start) paths.push("M" + pair(xy));
    else paths[paths.length-1] += " L" + pair(xy);
    visible = xy;
  });
  const tiles = [];
  for (let x = Math.floor(x0 / 256); x * 256 < x0 + width; x++) {
    for (let y = Math.max(0, Math.floor(y0 / 256)); y < count && y * 256 < y0 + height; y++) {
      const column = ((x % count) + count) % count;
      tiles.push({ key: [zoom,x,y].join("/"), left: x * 256 - x0, top: y * 256 - y0,
        uri: `https://tile.openstreetmap.org/${zoom}/${column}/${y}.png` });
    }
  }
  return { paths, outlines, labels, tiles, zoom, fit,
    first: route.length ? screen(route[0]) : null,
    last: route.length > 1 ? screen(route[route.length-1]) : null };
}
