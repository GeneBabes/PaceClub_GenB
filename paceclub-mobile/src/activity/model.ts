export type ActivityType = "walk" | "run" | "ride";
export type Point = {
  sample: number;
  segment: number;
  timestamp: number;
  latitude: number;
  longitude: number;
  accuracy: number;
};
export type Fix = Omit<Point, "sample" | "segment" | "accuracy"> & {
  accuracy: number | null;
  speed?: number | null;
  mocked?: boolean;
};
export type MotionSummary = {
  accelerometer: string;
  gyroscope: string;
  accelerationSamples: number;
  rotationSamples: number;
  peakG: number;
  peakRotation: number;
  alertAt: number;
};
export type SafetyEvent = {
  id: string;
  activityId: string;
  kind: "manual_sos" | "unusual_motion" | "sudden_stop";
  detectedAt: number;
  status: "prompted" | "confirmed_ok" | "no_response" | "call_requested";
  respondedAt: number | null;
  latitude: number | null;
  longitude: number | null;
};
export type RecordingOptions = {
  clubId?: string | null;
  challengeId?: string | null;
  autoPause?: boolean;
};
export type ActivityDetails = {
  title: string;
  description: string;
  photoName?: string;
};
export type LocalActivity = {
  // Only set by a separate claim confirmation after finishing a GPS route.
  territory?: import("./claims").Claim;
  // Private journal data stays on this device, separate from the GPS upload.
  details?: ActivityDetails;
  tracking?: "background" | "foreground";
  recordedInBackground?: boolean;
  // Auto-pause suspends the timer but leaves the GPS service running.
  autoPause?: boolean;
  autoPaused?: boolean;
  autoPauseCount?: number;
  stationarySince?: number;
  resumeCandidate?: Pick<Fix, "timestamp" | "latitude" | "longitude">;
  lastAccuracyM?: number;
  gpsIssue?: "weak" | "jump";
  // Cumulative active time at each full kilometre. Older drafts lack splits.
  splitTimesMs?: number[];
  clubId?: string | null;
  challengeId?: string | null;
  motion?: MotionSummary;
  safetyEvents?: SafetyEvent[];
  version: 1;
  id: string;
  userId: string;
  type: ActivityType;
  phase: "recording" | "paused" | "finished";
  sync: "draft" | "queued" | "synced";
  startedAt: number;
  endedAt: number | null;
  updatedAt: number;
  activeMs: number;
  activeSince: number | null;
  distanceM: number;
  pointCount: number;
  rejected: number;
  segment: number;
  lastPoint: Point | null;
  lastSampleAt: number;
  pauseReason: string;
  syncError: string;
};
export const MAX_ACCURACY_M = 35;
export const MAX_GAP_MS = 20_000;
export const MAX_SESSION_MS = 12 * 60 * 60 * 1000;
export const STILL_MS = 15_000;
const MAX_OBSERVATION_GAP_MS = 8_000;
const speedLimits = { walk: 7, run: 12, ride: 40 };
export function createActivity(
  id: string,
  userId: string,
  type: ActivityType,
  now: number,
): LocalActivity {
  return {
    version: 1,
    id,
    userId,
    type,
    phase: "recording",
    sync: "draft",
    startedAt: now,
    endedAt: null,
    updatedAt: now,
    activeMs: 0,
    activeSince: now,
    splitTimesMs: [],
    distanceM: 0,
    pointCount: 0,
    rejected: 0,
    segment: 0,
    lastPoint: null,
    lastSampleAt: 0,
    pauseReason: "",
    syncError: "",
  };
}
export function activeMs(a: LocalActivity, now: number) {
  return (
    a.activeMs +
    (a.phase === "recording" && a.activeSince !== null
      ? Math.max(0, now - a.activeSince)
      : 0)
  );
}
export function pauseActivity(
  a: LocalActivity,
  now: number,
  reason: string,
): LocalActivity {
  if (a.phase !== "recording") return a;
  const at = Math.max(a.updatedAt, now);
  return {
    ...a,
    phase: "paused",
    activeMs: activeMs(a, at),
    activeSince: null,
    autoPaused: false,
    stationarySince: undefined,
    resumeCandidate: undefined,
    lastAccuracyM: undefined,
    gpsIssue: undefined,
    lastPoint: null,
    segment: a.segment + 1,
    updatedAt: at,
    pauseReason: reason,
  };
}
export function resumeActivity(a: LocalActivity, now: number): LocalActivity {
  if (a.phase !== "paused")
    throw new Error("Only a paused activity can resume.");
  if (now < a.updatedAt || now - a.startedAt >= MAX_SESSION_MS)
    throw new Error("Finish this activity and start a new one.");
  return {
    ...a,
    phase: "recording",
    activeSince: now,
    updatedAt: now,
    pauseReason: "",
    lastPoint: null,
  };
}
export function recoverActivity(a: LocalActivity): LocalActivity {
  // Never count time after the last durable checkpoint when the process was killed.
  return pauseActivity(
    recoverCheckIns(a),
    a.updatedAt,
    "Recording was interrupted. Your saved route is safe. Tap Resume when ready.",
  );
}
function endAutoPause(a: LocalActivity, at: number): LocalActivity {
  return {
    ...a,
    autoPaused: false,
    activeSince: at,
    resumeCandidate: undefined,
    lastPoint: null,
    segment: a.segment + 1,
  };
}
export function setAutoPause(a: LocalActivity, enabled: boolean, now: number): LocalActivity {
  if (a.phase === "finished" || !!a.autoPause === enabled) return a;
  const at = Math.max(a.updatedAt, now);
  return {
    ...(!enabled && a.autoPaused ? endAutoPause(a, at) : a),
    autoPause: enabled,
    stationarySince: undefined,
    updatedAt: at,
  };
}
export function finishActivity(a: LocalActivity, now: number): LocalActivity {
  if (a.phase === "finished") return a;
  const paused = pauseActivity(a, now, "");
  return {
    ...paused,
    phase: "finished",
    endedAt: Math.max(now, paused.updatedAt),
    updatedAt: Math.max(now, paused.updatedAt),
  };
}
export function distanceBetween(
  a: Pick<Point, "latitude" | "longitude">,
  b: Pick<Point, "latitude" | "longitude">,
) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}
type FixResult = { activity: LocalActivity; point?: Point };

// Only continuous observations can establish a stop. Use the GPS clock here
// because a whole lock-screen batch can arrive in a single callback.
function stationary(a: LocalActivity, fix: Fix, reliable: boolean): FixResult {
  const since = reliable && a.autoPause
    ? a.stationarySince ?? fix.timestamp
    : undefined;
  const stopped = since !== undefined && fix.timestamp - since >= STILL_MS;
  return {
    activity: {
      ...a,
      stationarySince: stopped ? undefined : since,
      ...(stopped && {
        autoPaused: true,
        autoPauseCount: (a.autoPauseCount ?? 0) + 1,
        activeMs: activeMs(a, fix.timestamp),
        activeSince: null,
      }),
    },
  };
}

function appendPoint(
  a: LocalActivity, fix: Fix, distance: number,
): FixResult {
  const point: Point = {
    sample: a.pointCount,
    segment: a.segment,
    timestamp: fix.timestamp,
    latitude: fix.latitude,
    longitude: fix.longitude,
    accuracy: fix.accuracy!,
  };
  const distanceM = a.distanceM + distance;
  let splitTimesMs = a.splitTimesMs;
  // Interpolate inside this one moving leg. A pause or a GPS gap starts
  // a new segment with zero added distance and cannot create a split.
  if (splitTimesMs && a.lastPoint && distance > 0) {
    const nextMetre = (splitTimesMs.length + 1) * 1000;
    if (nextMetre <= distanceM) {
      const fraction = (nextMetre - a.distanceM) / distance;
      const at = a.lastPoint.timestamp + (fix.timestamp - a.lastPoint.timestamp) * fraction;
      splitTimesMs = [...splitTimesMs, Math.round(activeMs(a, at))];
    }
  }
  return {
    activity: {
      ...a, distanceM, splitTimesMs,
      pointCount: a.pointCount + 1,
      lastPoint: point,
      stationarySince: undefined,
    },
    point,
  };
}

export function addFix(
  a: LocalActivity,
  fix: Fix,
  now: number,
  delivery: "live" | "batch" = "live",
): FixResult {
  if (a.phase !== "recording") return { activity: a };
  const { timestamp, accuracy, speed } = fix;
  if (timestamp < (a.activeSince ?? a.startedAt) || timestamp <= a.lastSampleAt)
    return { activity: a };
  if (
    !Number.isFinite(fix.latitude) || Math.abs(fix.latitude) > 90 ||
    !Number.isFinite(fix.longitude) || Math.abs(fix.longitude) > 180 ||
    accuracy === null || !Number.isFinite(accuracy) ||
    accuracy < 0 || accuracy > MAX_ACCURACY_M ||
    !Number.isFinite(timestamp) || timestamp > now + 2000 ||
    (delivery === "live" && now - timestamp > 15_000) || fix.mocked
  ) {
    return {
      activity: {
        ...a, rejected: a.rejected + 1, gpsIssue: "weak",
        stationarySince: undefined, resumeCandidate: undefined,
      },
    };
  }
  const continuous = timestamp - a.lastSampleAt <= MAX_OBSERVATION_GAP_MS;
  const next: LocalActivity = {
    ...a,
    lastSampleAt: timestamp,
    lastAccuracyM: accuracy,
    gpsIssue: undefined,
    updatedAt: Math.max(a.updatedAt, now),
    stationarySince: continuous ? a.stationarySince : undefined,
  };
  const last = a.lastPoint;
  if (!last) return appendPoint(next, fix, 0);

  const dt = timestamp - last.timestamp;
  const gap = distanceBetween(last, fix);
  const maxSpeed = speedLimits[a.type];
  const hasSpeed = speed != null && Number.isFinite(speed) && speed >= 0;
  const slow = hasSpeed && speed < (a.type === "ride" ? 0.8 : 0.4);
  const uncertainty = Math.max(accuracy, last.accuracy);
  // A reported standstill needs a wider noise radius than a moving fix.
  const radius = slow ? Math.max(8, uncertainty * 1.5)
    : Math.max(3, uncertainty * (hasSpeed ? 0.5 : 0.8));
  if (a.autoPaused) {
    const candidate = continuous ? a.resumeCandidate : undefined;
    const moved = gap >= Math.max(5, radius, accuracy) && accuracy <= 20;
    if (!moved || (hasSpeed && speed > maxSpeed))
      return { activity: { ...next, resumeCandidate: undefined } };

    // Require a second plausible observation away from the stop. A single
    // noisy fix must never start the timer or draw a line across the stop.
    if (candidate) {
      const travel = distanceBetween(candidate, fix);
      const seconds = (timestamp - candidate.timestamp) / 1000;
      if (travel <= maxSpeed * seconds) {
        if ((hasSpeed && !slow) || gap - distanceBetween(last, candidate) >= 2)
          return appendPoint(endAutoPause(next, timestamp), fix, 0);
        // With no speed sensor, a slow walker may need several 1 Hz fixes
        // to move two metres. Keep the reference for a short window.
        if (timestamp - candidate.timestamp < MAX_OBSERVATION_GAP_MS)
          return { activity: next };
      }
    }
    return { activity: { ...next, resumeCandidate: {
      timestamp, latitude: fix.latitude, longitude: fix.longitude,
    } } };
  }

  if (dt <= MAX_GAP_MS && gap > maxSpeed * dt / 1000) {
    return {
      activity: {
        ...next, rejected: a.rejected + 1, gpsIssue: "jump",
        lastPoint: null, segment: a.segment + 1, stationarySince: undefined,
      },
    };
  }
  if (gap < radius && timestamp - a.lastSampleAt <= MAX_GAP_MS)
    return stationary(next, fix, accuracy <= 20 && (slow || !hasSpeed));
  if (dt > MAX_GAP_MS)
    return appendPoint({ ...next, segment: a.segment + 1 }, fix, 0);
  return appendPoint(next, fix, gap);
}
export function submissionProblem(a: LocalActivity) {
  if (a.phase !== "finished" || a.endedAt === null)
    return "Finish the activity before submitting.";
  if (a.pointCount < 2 || a.distanceM < 10 || a.activeMs < 10_000)
    return "Record at least 10 metres and 10 seconds with GPS before submitting.";
  return "";
}
export function duration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 3600)
    .toString()
    .padStart(2, "0")}:${Math.floor((s / 60) % 60)
    .toString()
    .padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;
}
export function pace(distanceM: number, seconds: number) {
  if (distanceM < 10 || seconds <= 0) return "—";
  const value = Math.round(seconds / (distanceM / 1000));
  return `${Math.floor(value / 60)}:${(value % 60).toString().padStart(2, "0")}`;
}

// On recovery, an unanswered prompt is never treated as confirmation of safety.
export function recoverCheckIns(a: LocalActivity): LocalActivity {
  if (!a.safetyEvents?.some((e) => e.status === "prompted")) return a;
  return {
    ...a,
    sync: a.sync === "synced" ? "queued" : a.sync,
    safetyEvents: a.safetyEvents.map((e) =>
      e.status === "prompted"
        ? { ...e, status: "no_response", respondedAt: null }
        : e,
    ),
  };
}
