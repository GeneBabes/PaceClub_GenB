export type MapCamera = { x: number; y: number; zoom: number };
type Touch = { locationX: number; locationY: number };
export const homeCamera: MapCamera = { x: 0, y: 0, zoom: 0 };

// Capture the midpoint relative to the viewport centre. At the end of
// a pinch, the same street stays under the fingers even during a drag.
function measure(touches: readonly Touch[], width: number, height: number) {
  const [a, b = a] = touches;
  return {
    x: (a.locationX + b.locationX - width) / 2,
    y: (a.locationY + b.locationY - height) / 2,
    spread: Math.max(4, Math.hypot(b.locationX - a.locationX, b.locationY - a.locationY)),
    count: touches.length,
  };
}

export function mapGesture(start: MapCamera, fit: number, width: number, height: number, touches: readonly Touch[]) {
  let anchor = measure(touches, width, height);
  let base = start, camera = start;
  let tapped = touches.length === 1;
  function move(points: readonly Touch[]) {
    if (!points.length) return camera;
    const next = measure(points, width, height);
    if (next.count !== anchor.count) {
      // A finger was added or lifted. Switch modes without jumping.
      tapped = false;
      base = camera;
      anchor = next;
      return camera;
    }
    if (tapped && Math.hypot(next.x - anchor.x, next.y - anchor.y) < 5) return camera;
    tapped = false;
    const zoom = Math.max(-fit, Math.min(19 - fit, base.zoom + Math.log2(next.spread / anchor.spread)));
    const scale = 2 ** (zoom - base.zoom);
    camera = {
      x: next.x + (base.x - anchor.x) * scale,
      y: next.y + (base.y - anchor.y) * scale,
      zoom,
    };
    return camera;
  }
  return { move, isTap: () => tapped, camera: () => camera };
}
