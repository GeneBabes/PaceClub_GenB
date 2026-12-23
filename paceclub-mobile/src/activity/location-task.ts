import { AppState, PermissionsAndroid, Platform } from "react-native";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import {
  addFix, MAX_GAP_MS, MAX_SESSION_MS, pauseActivity, recoverActivity,
  type LocalActivity, type Point,
} from "./model";
import { localStore } from "./store";

const taskName = "paceclub-activity-gps-v1";

// Native callbacks, button presses and account changes must run in order.
let tail: Promise<unknown> = Promise.resolve();
export function runRecorder<T>(work: () => Promise<T>): Promise<T> {
  const next = tail.then(work);
  tail = next.catch(() => {});
  return next;
}

type Update = { activity: LocalActivity; points?: Point[] };
type Listener = { update: (change: Update) => void; failure: (error: unknown) => void };
let listener: Listener | undefined;
let attachedId: string | undefined;
let foregroundWatch: Location.LocationSubscription | undefined;

export function observeTracking(observer: Listener) {
  listener = observer;
  return () => {
    if (listener === observer) listener = undefined;
  };
}

export async function trackingMode(): Promise<"background" | "foreground"> {
  if (!(await TaskManager.isAvailableAsync())) return "foreground";
  if (Platform.OS === "ios") {
    const permission = await Location.requestBackgroundPermissionsAsync();
    return permission.granted ? "background" : "foreground";
  }
  if (Platform.OS !== "android") return "foreground";

  // An Android location foreground service started by the user while the app
  // is visible only needs while-in-use location access. Notification consent
  // controls visibility in the drawer, not whether the service may run.
  if (Platform.Version >= 33) {
    const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
    if (!(await PermissionsAndroid.check(permission))) {
      await PermissionsAndroid.request(permission);
    }
  }
  return "background";
}

async function registered() {
  return (await TaskManager.isAvailableAsync()) &&
    Location.hasStartedLocationUpdatesAsync(taskName);
}

export async function stopTracking() {
  attachedId = undefined;
  foregroundWatch?.remove();
  foregroundWatch = undefined;
  if (await registered()) await Location.stopLocationUpdatesAsync(taskName);
}

export function limitReached(a: LocalActivity, now: number) {
  return now < a.updatedAt || now - a.startedAt >= MAX_SESSION_MS;
}

// A task registration can survive a process kill. Don't count a long gap
// since the last persisted fix as movement on a cold launch.
function interrupted(a: LocalActivity, now: number) {
  return limitReached(a, now) ||
    (attachedId !== a.id && now - a.updatedAt > 90_000);
}

export async function reconcileTracking(owner: string | null) {
  const running = await registered();
  const canRecord = running && (await Location.getForegroundPermissionsAsync()).granted &&
    await Location.hasServicesEnabledAsync();
  const now = Date.now();
  const result = await localStore.change("tracker", a => ({
    activity: canRecord && a.userId === owner && !interrupted(a, now)
      ? a
      : recoverActivity(a),
  }));
  if (result?.activity.phase === "recording") {
    attachedId = result.activity.id;
  } else if (running || foregroundWatch) {
    await stopTracking();
  }
}

function applyLocations(
  a: LocalActivity,
  locations: Location.LocationObject[],
  background: boolean,
  error?: string,
): Update {
  const now = Date.now();
  if (a.phase !== "recording") return { activity: a };
  if (error) return { activity: pauseActivity(a, a.updatedAt, error) };
  if (limitReached(a, now)) return { activity: recoverActivity(a) };

  // On a cold start a delayed batch may cover the entire time since the
  // checkpoint. Require continuous fixes before trusting a long interval.
  const coldGap = interrupted(a, now);
  let coveredUntil = a.updatedAt;
  let activity = a;
  const points: Point[] = [];
  for (const location of [...locations].sort((a, b) => a.timestamp - b.timestamp)) {
    const { timestamp, coords, mocked } = location;
    const result = addFix(activity, {
      timestamp, latitude: coords.latitude, longitude: coords.longitude,
      accuracy: coords.accuracy, speed: coords.speed, mocked,
    }, now, a.tracking === "background" ? "batch" : "live");
    activity = result.activity;
    if (coldGap && !activity.gpsIssue && activity.lastSampleAt - coveredUntil <= MAX_GAP_MS) {
      coveredUntil = Math.max(coveredUntil, activity.lastSampleAt);
    }
    if (result.point) points.push(result.point);
  }
  if (coldGap && now - coveredUntil > MAX_GAP_MS) return { activity: recoverActivity(a) };
  return {
    activity: {
      ...activity, updatedAt: now,
      recordedInBackground: activity.recordedInBackground || (background && points.length > 0),
    },
    points,
  };
}

function deliver(
  target: "tracker" | LocalActivity,
  locations: Location.LocationObject[],
  background: boolean,
  error?: string,
) {
  return runRecorder(async () => {
    // A stale foreground watcher must not pause or update a new session.
    if (target === "tracker" && foregroundWatch) return;
    if (target !== "tracker" && (!foregroundWatch || target.id !== attachedId)) return;
    try {
      const change = await localStore.change(target, a =>
        applyLocations(a, locations, background, error));
      if (change) listener?.update(change);
      if (!change || change.activity.phase !== "recording") {
        await stopTracking();
      } else {
        attachedId = change.activity.id;
      }
    } catch (e) {
      listener?.failure(e);
      await stopTracking();
    }
  });
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
  taskName,
  async ({ data, error, executionInfo }) => {
    const background = (executionInfo.appState ?? AppState.currentState) !== "active";
    await deliver("tracker", data?.locations ?? [], background,
      error ? "GPS stopped. Check Location settings, then tap Resume." : undefined);
  },
);

export async function startTracking(activity: LocalActivity) {
  const gps: Location.LocationOptions = {
    accuracy: Location.Accuracy.Highest,
    timeInterval: activity.type === "walk" ? 3000 : 2000,
    // Stationary fixes are needed for auto-pause and durable checkpoints.
    distanceInterval: 0,
  };
  if (activity.tracking === "background") {
    await Location.startLocationUpdatesAsync(taskName, {
      ...gps,
      activityType: Location.ActivityType.Fitness,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      deferredUpdatesDistance: 0,
      deferredUpdatesInterval: 0,
      ...(Platform.OS === "android" ? {
        foregroundService: {
          notificationTitle: "PaceClub · GPS active for your " + activity.type,
          notificationBody: "Open PaceClub to pause or finish.",
          notificationColor: "#9e4178",
          killServiceOnDestroy: false,
        },
      } : {}),
    });
  } else {
    foregroundWatch = await Location.watchPositionAsync(
      gps,
      location => void deliver(activity, [location], false),
      () => void deliver(activity, [], false, "GPS stopped. Check Location settings, then tap Resume."),
    );
  }
  attachedId = activity.id;
}
