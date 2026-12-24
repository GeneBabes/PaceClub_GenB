import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import * as Location from "expo-location";
import { randomUUID } from "expo-crypto";
import { useKeepAwake } from "expo-keep-awake";
import { supabase } from "../../lib/supabase";
import {
  createActivity,
  finishActivity,
  pauseActivity,
  recoverActivity,
  recoverCheckIns,
  resumeActivity,
  setAutoPause,
  submissionProblem,
  type ActivityType,
  type LocalActivity,
  type Point,
  type RecordingOptions,
  type SafetyEvent,
} from "../activity/model";
import {
  limitReached, observeTracking, reconcileTracking, runRecorder,
  startTracking, stopTracking, trackingMode,
} from "../activity/location-task";
import { useMotion } from "../activity/motion";
import { removeSavedPhoto, saveActivityDetails, type DetailsDraft } from "../activity/details";
import { localStore } from "../activity/store";
import { uploadActivity } from "../activity/sync";
import { extendClaim, queueClaim, sendClaim } from "../activity/claims";
import type { LoopRange } from "../activity/loops";
import { useAuth } from "./AuthProvider";

function Awake() {
  useKeepAwake("paceclub-recording");
  return null;
}
const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Please try again.";
type Recorder = {
  activity: LocalActivity | null;
  activities: LocalActivity[];
  points: Point[];
  ready: boolean;
  busy: boolean;
  syncing: boolean;
  message: string;
  toggleAutoPause: (enabled: boolean) => Promise<void>;
  fatal: boolean;
  saveSafety: (event: SafetyEvent) => Promise<void>;
  start: (type: ActivityType, options?: RecordingOptions) => Promise<string | undefined>;
  pause: (reason?: string) => Promise<void>;
  resume: () => Promise<void>;
  finish: () => Promise<string | undefined>;
  discard: (id: string) => Promise<boolean | undefined>;
  saveDetails: (id: string, draft: DetailsDraft) => Promise<void>;
  submit: (id: string) => Promise<void>;
  claim: (id: string, ranges: LoopRange[]) => Promise<void>;
  extendLoop: (activity: LocalActivity, range: LoopRange) => Promise<void>;
  retry: () => Promise<void>;
  reload: () => void;
};
const RecorderContext = createContext<Recorder | null>(null);
export function RecorderProvider({ children }: { children: ReactNode }) {
  const { session, ready: authReady } = useAuth();
  const userId = session?.user.id ?? null;
  const owner = useRef<string | null>(null);
  const current = useRef<LocalActivity | null>(null);
  const actionLock = useRef(false),
    syncLock = useRef(false);
  const foreground = useRef(AppState.currentState === "active");
  const retryTimes = useRef(
    new Map<string, { failures: number; at: number }>(),
  );
  const [activity, setActivity] = useState<LocalActivity | null>(null);
  const motion = useMotion(activity);
  const [activities, setActivities] = useState<LocalActivity[]>([]);
  const [points, setPoints] = useState<Point[]>([]);
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [syncing, setSyncing] = useState(false);
  const [fatal, setFatal] = useState(false),
    [message, setMessage] = useState("");
  const [reloadIndex, setReloadIndex] = useState(0);
  const publish = useCallback((a: LocalActivity) => {
    current.current = a.phase === "finished" ? null : a;
    if (owner.current !== a.userId) return;
    setActivity(current.current);
    setActivities((prev) =>
      [a, ...prev.filter((item) => item.id !== a.id)].sort(
        (a, b) => b.startedAt - a.startedAt,
      ),
    );
  }, []);
  const storageFailure = useCallback((error: unknown) => {
    if (current.current) {
      current.current = recoverActivity(current.current);
      setActivity(current.current);
    }
    setFatal(true);
    setMessage(`Recording stopped. ${errorText(error)} Reload your saved activity before continuing.`);
    void runRecorder(stopTracking).catch(e => setMessage(errorText(e)));
  }, []);

  useEffect(() => observeTracking({
    update({ activity: next, points: batch }) {
      if (next.userId !== owner.current || next.id !== current.current?.id) return;
      current.current = next;
      // Avoid rendering the live map under the lock screen. Reload from
      // SQLite on return, including samples saved by a headless runtime.
      if (!foreground.current) return;
      publish(next);
      if (batch?.length) setPoints(previous => [...previous, ...batch]);
    },
    failure: storageFailure,
  }), [publish, storageFailure]);

  const pause = useCallback(
    async (reason = "Paused by you.") => {
      const at = Date.now();
      await runRecorder(async () => {
        const a = current.current;
        if (!a || a.phase !== "recording") return;
        const next = await localStore.change(a, saved => ({
          activity: pauseActivity({
            ...saved,
            ...(motion.current ? { motion: { ...motion.current } } : {}),
          }, at, reason),
        }));
        if (next) publish(next.activity);
        await stopTracking();
      }).catch(storageFailure);
    },
    [publish, storageFailure, motion],
  );
  const refreshList = useCallback(async (id: string) => {
    const list = await localStore.list(id);
    if (owner.current === id) setActivities(list);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    owner.current = userId;
    void runRecorder(async () => {
      if (owner.current !== userId) return;
      setReady(false);
      setActivities([]);
      setActivity(null);
      setPoints([]);
      setMessage("");
      setFatal(false);
      current.current = null;
      await reconcileTracking(userId);
      if (!userId) {
        setReady(true);
        return;
      }
      const restored = await localStore.list(userId);
      for (const [index, a] of restored.entries()) {
        // Old foreground-only recordings cannot survive process termination.
        const interrupted = a.phase === "recording" && a.tracking !== "background";
        if (!interrupted && !a.safetyEvents?.some(e => e.status === "prompted")) continue;
        const changed = await localStore.change(a, saved => ({
          activity: interrupted ? recoverActivity(saved) : recoverCheckIns(saved),
        }));
        if (changed) restored[index] = changed.activity;
      }
      const live = restored.find(a => a.phase !== "finished");
      const route = live ? await localStore.points(userId, live.id) : [];
      if (owner.current !== userId) return;
      setActivities(restored);
      if (live) {
        publish(live);
        setPoints(route);
      }
      setReady(true);
    }).catch(storageFailure);
  }, [authReady, userId, reloadIndex, publish, storageFailure]);

  useEffect(() => {
    const listener = AppState.addEventListener("change", state => {
      foreground.current = state === "active";
      const a = current.current;
      if (!a) return;
      if (!foreground.current) {
        if (a.tracking !== "background" && a.phase === "recording") {
          void pause("Screen-only recording paused. Open PaceClub and tap Resume.");
        }
        return;
      }
      void runRecorder(async () => {
        if (a.id !== current.current?.id || a.userId !== owner.current) return;
        if (a.tracking === "background") await reconcileTracking(a.userId);
        const saved = (await localStore.list(a.userId)).find(item => item.id === a.id);
        if (!saved || saved.phase === "finished") return;
        const route = await localStore.points(a.userId, a.id);
        if (owner.current !== a.userId) return;
        publish(saved);
        setPoints(route);
      }).catch(storageFailure);
    });
    return () => listener.remove();
  }, [pause, publish, storageFailure]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!foreground.current || current.current?.phase !== "recording") return;
      void runRecorder(async () => {
        const a = current.current;
        if (!a || a.phase !== "recording" || a.userId !== owner.current) return;
        const now = Date.now();
        const next = await localStore.change(a, saved => ({
          activity: saved.phase !== "recording" ? saved : limitReached(saved, now)
            ? pauseActivity(saved, saved.updatedAt, "Recording limit or clock change detected. Finish this activity.")
            : {
                ...saved, updatedAt: now,
                ...(motion.current ? { motion: { ...motion.current } } : {}),
              },
        }));
        if (next) publish(next.activity);
        if (next?.activity.phase !== "recording") await stopTracking();
      }).catch(storageFailure);
    }, 5000);
    return () => clearInterval(timer);
  }, [publish, storageFailure, motion]);
  const withAction = useCallback(
    async <T,>(work: () => Promise<T>): Promise<T | undefined> => {
      if (actionLock.current) return;
      actionLock.current = true;
      setBusy(true);
      setMessage("");
      try {
        return await work();
      } catch (e) {
        setMessage(errorText(e));
      } finally {
        actionLock.current = false;
        setBusy(false);
      }
    },
    [],
  );
  const begin = useCallback(
    async (type?: ActivityType, options: RecordingOptions = {}) => {
      return withAction(async () => {
        const id = owner.current;
        if (!id || !ready || fatal)
          throw new Error("Sign in and load your saved activities first.");
        if (!(await Location.hasServicesEnabledAsync()))
          throw new Error(
            "Turn on Location services on your phone, then try again.",
          );
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== "granted")
          throw new Error(
            "Location permission is needed to record a route. Enable it in your phone settings.",
          );
        const mode = await trackingMode();
        return runRecorder(async () => {
          if (!foreground.current || owner.current !== id)
            throw new Error("Return to PaceClub and try again.");
          const a = current.current;
          if (type && a)
            throw new Error("Finish or discard your current activity first.");
          if (!type && !a) throw new Error("There is no activity to resume.");
          const next: LocalActivity = {
            ...(type
              ? { ...createActivity(randomUUID(), id, type, Date.now()), ...options }
              : resumeActivity(a!, Date.now())),
            tracking: mode,
          };
          try {
            await localStore.save(next);
          } catch (error) {
            storageFailure(error);
            return;
          }
          try {
            if (!foreground.current || owner.current !== id)
              throw new Error("Return to PaceClub and try again.");
            await startTracking(next);
            publish(next);
            if (type) setPoints([]);
            if (mode === "foreground" && !foreground.current) {
              void pause("Screen-only recording paused. Tap Resume to continue.");
            }
            return next.id;
          } catch (error) {
            const paused = await localStore.change(next, saved => ({
              activity: pauseActivity(saved, saved.updatedAt, "GPS could not start. Tap Resume to retry."),
            })).catch(storageFailure);
            if (paused) publish(paused.activity);
            await stopTracking();
            throw error;
          }
        });
      });
    },
    [withAction, ready, fatal, publish, pause, storageFailure],
  );
  const toggleAutoPause = useCallback(
    async (enabled: boolean) => {
      await withAction(() => runRecorder(async () => {
        const a = current.current;
        if (!a || a.userId !== owner.current || fatal) return;
        const next = await localStore.change(a, saved => ({
          activity: setAutoPause(saved, enabled, Date.now()),
        }));
        if (next) publish(next.activity);
      }).catch(storageFailure));
    },
    [withAction, fatal, publish, storageFailure],
  );
  const finish = useCallback(
    async () =>
      withAction(async () => {
        const at = Date.now();
        return runRecorder(async () => {
          const a = current.current;
          if (!a || a.userId !== owner.current) return;
          const saved = await localStore.change(a, latest => ({
            activity: finishActivity({
              ...latest,
              ...(motion.current ? { motion: { ...motion.current } } : {}),
            }, at),
          })).catch(storageFailure);
          if (!saved) return;
          publish(saved.activity);
          await stopTracking();
          return saved.activity.id;
        });
      }),
    [withAction, publish, storageFailure, motion],
  );
  const saveDetails = useCallback(
    async (id: string, draft: DetailsDraft) => {
      if (!userId || owner.current !== userId) throw Error("Sign in to the recording account.");
      await saveActivityDetails({ userId, id }, draft);
      // A different activity can be recording while a summary is edited.
      await refreshList(userId);
    },
    [userId, refreshList],
  );
  const discard = useCallback(
    async (id: string) => {
      return withAction(async () => {
        return runRecorder(async () => {
          const user = owner.current;
          if (!user) return;
          const removed = await localStore.discard(user, id);
          if (!removed) return;
          if (current.current?.id === id) {
            current.current = null;
            setActivity(null);
            setPoints([]);
            await stopTracking();
          }
          await refreshList(user);
          removeSavedPhoto(removed.details?.photoName);
          return true;
        });
      });
    },
    [withAction, refreshList],
  );
  const syncNow = useCallback(
    async (force = false) => {
      const id = owner.current;
      if (!id || syncLock.current || !foreground.current) return;
      syncLock.current = true;
      setSyncing(true);
      try {
        const list = await localStore.list(id);
        for (const a of list.filter((a) => a.sync === "queued")) {
          if (owner.current !== id || !foreground.current) break;
          const retry = retryTimes.current.get(a.id);
          if (!force && retry && retry.at > Date.now()) continue;
          try {
            await uploadActivity(
              supabase,
              a,
              await localStore.points(id, a.id),
            );
            await localStore.markUploaded(
              id,
              a.id,
              JSON.stringify(a.safetyEvents || []),
            );
            retryTimes.current.delete(a.id);
          } catch (e) {
            const failures = (retry?.failures ?? 0) + 1;
            retryTimes.current.set(a.id, {
              failures,
              at:
                Date.now() +
                Math.min(300_000, 15_000 * 2 ** Math.min(failures, 5)),
            });
            await localStore.syncState(id, a.id, "queued", errorText(e));
          }
        }
        // A pending claim must never make a successful activity upload retry.
        // Re-read after markUploaded so only a durable opt-in can publish land.
        if (list.some(a => a.territory?.status === "queued")) {
          for (const a of await localStore.list(id)) {
            if (owner.current !== id || !foreground.current) break;
            if (a.sync !== "synced" || a.territory?.status !== "queued") continue;
            const key = "claim:" + a.id;
            const retry = retryTimes.current.get(key);
            if (!force && retry && retry.at > Date.now()) continue;
            try {
              const result = await sendClaim(supabase, a);
              await localStore.change(a, saved => ({
                activity: saved.territory?.status === "queued" ? { ...saved, territory: result } : saved,
              }));
              retryTimes.current.delete(key);
            } catch {
              const failures = (retry?.failures ?? 0) + 1;
              retryTimes.current.set(key, {
                failures, at: Date.now() + Math.min(300_000, 15_000 * 2 ** Math.min(failures, 5)),
              });
            }
          }
        }
        await refreshList(id);
      } catch (e) {
        if (owner.current === id) setMessage(`Upload paused: ${errorText(e)}`);
      } finally {
        syncLock.current = false;
        setSyncing(false);
      }
    },
    [refreshList],
  );
  useEffect(() => {
    if (!ready || !userId) return;
    void syncNow();
    const timer = setInterval(() => void syncNow(), 15_000);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncNow();
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [ready, userId, syncNow]);
  const submit = useCallback(
    async (id: string) => {
      await withAction(async () => {
        const user = owner.current;
        if (!user) throw new Error("Sign in first.");
        const a = (await localStore.list(user)).find((a) => a.id === id);
        if (!a) throw new Error("Saved activity not found.");
        const problem = submissionProblem(a);
        if (problem) throw new Error(problem);
        if (a.sync === "synced") return;
        await localStore.syncState(user, id, "queued");
        await refreshList(user);
        void syncNow(true);
      });
    },
    [withAction, refreshList, syncNow],
  );
  const claim = useCallback(
    async (id: string, ranges: LoopRange[]) => {
      await withAction(async () => {
        if (!userId || owner.current !== userId) throw Error("Sign in to the recording account.");
        const result = await localStore.change({ id, userId }, saved => ({
          activity: queueClaim(saved, ranges),
        }));
        if (!result) throw Error("Saved activity not found.");
        await refreshList(userId);
        void syncNow(true);
      });
    }, [withAction, refreshList, syncNow, userId],
  );
  const extendLoop = useCallback(
    async (a: LocalActivity, range: LoopRange) => {
      await withAction(async () => {
        if (owner.current !== a.userId) throw Error("Sign in to the recording account.");
        const result = await extendClaim(supabase, a, range);
        const updated = await localStore.change(a, saved => ({
          activity: { ...saved, territory: result },
        }));
        if (!updated) throw Error("Saved activity not found.");
        await refreshList(a.userId);
      });
    }, [withAction, refreshList],
  );
  const saveSafety = useCallback(
    async (event: SafetyEvent) => {
      await runRecorder(async () => {
        const user = owner.current;
        if (!user) return;
        const saved = await localStore.change({ userId: user, id: event.activityId }, a => {
          const events = [
            ...(a.safetyEvents || []).filter(e => e.id !== event.id),
            event,
          ];
          if (events.length > 100) throw Error("Check-in event limit reached.");
          return {
            activity: {
              ...a, safetyEvents: events,
              sync: a.sync === "synced" ? "queued" : a.sync,
            },
          };
        });
        if (!saved) return;
        if (current.current?.id === event.activityId) publish(saved.activity);
        else await refreshList(user);
      });
    },
    [publish, refreshList],
  );
  const own = activity?.userId === userId ? activity : null;
  return (
    <RecorderContext.Provider
      value={{
        activity: own,
        activities: activities.filter((a) => a.userId === userId),
        points: own ? points : [],
        ready,
        busy,
        syncing,
        message,
        toggleAutoPause,
        saveDetails,
        fatal,
        saveSafety,
        start: (type, options) => begin(type, options),
        resume: async () => { await begin(); },
        pause,
        finish,
        discard,
        submit,
        claim,
        extendLoop,
        retry: () => syncNow(true),
        reload: () => setReloadIndex((n) => n + 1),
      }}
    >
      {own?.phase === "recording" && own.tracking === "foreground" && !fatal && <Awake />}
      {children}
    </RecorderContext.Provider>
  );
}
export function useRecorder() {
  const value = useContext(RecorderContext);
  if (!value) throw new Error("RecorderProvider is missing.");
  return value;
}
