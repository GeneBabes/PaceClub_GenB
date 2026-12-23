import {
  distanceBetween, MAX_GAP_MS, pace,
  type ActivityType, type LocalActivity, type Point,
} from "./model";

export function gpsStatus(a: LocalActivity, now: number) {
  if (a.phase !== "recording") return { bars: 0, label: "GPS off" };
  if (a.gpsIssue === "jump") return { bars: 0, label: "GPS jump ignored" };
  if (a.gpsIssue === "weak") return { bars: 0, label: "Weak GPS" };
  const accuracy = a.lastAccuracyM ?? a.lastPoint?.accuracy;
  if (accuracy == null || now - a.lastSampleAt > MAX_GAP_MS)
    return { bars: 0, label: "Finding GPS" };
  return {
    bars: accuracy <= 10 ? 3 : accuracy <= 20 ? 2 : 1,
    label: `GPS ±${Math.ceil(accuracy)} m`,
  };
}

export function speedKmh(metres: number, seconds: number) {
  if (metres < 10 || seconds <= 0) return "—";
  return (3.6 * metres / seconds).toFixed(1);
}

export function rate(type: ActivityType, metres: number, seconds: number) {
  return type === "ride" ? speedKmh(metres, seconds) : pace(metres, seconds);
}

// Walk back through only the most recent uninterrupted 30 seconds. Don't
// extrapolate speed while GPS is missing, stationary or still warming up.
export function currentRate(a: LocalActivity, points: Point[], now: number) {
  const end = a.lastPoint;
  if (!end || a.phase !== "recording" || a.autoPaused || a.gpsIssue ||
      end.sample !== points.length - 1 || now - end.timestamp > 10_000)
    return "—";
  let metres = 0;
  let ms = 0;
  for (let i = points.length - 1; i > 0 && ms < 30_000; i--) {
    const p = points[i], previous = points[i - 1];
    const dt = p.timestamp - previous.timestamp;
    if (previous.segment !== end.segment || dt <= 0 || dt > MAX_GAP_MS) break;
    const take = Math.min(dt, 30_000 - ms);
    metres += distanceBetween(previous, p) * take / dt;
    ms += take;
  }
  return ms < 4000 ? "—" : rate(a.type, metres, ms / 1000);
}

export function splitSeconds(times: number[], index: number) {
  return (times[index] - (times[index - 1] ?? 0)) / 1000;
}
