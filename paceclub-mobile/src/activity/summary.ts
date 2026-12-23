import { splitSeconds } from "./metrics";
import { submissionProblem, type LocalActivity } from "./model";

export function activityTitle(a: LocalActivity) {
  if (a.details?.title) return a.details.title;
  const hour = new Date(a.startedAt).getHours();
  const part = hour < 5 ? "Night" : hour < 12 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
  return `${part} ${a.type}`;
}

export function postCaption(a: LocalActivity) {
  return [activityTitle(a), a.details?.description].filter(Boolean).join("\n\n");
}

export function summarySplits(a: LocalActivity) {
  const times = a.splitTimesMs;
  // Older builds didn't save active time at each crossing. Never estimate
  // a split across pauses from the GPS timestamps alone.
  if (!times || times.length !== Math.floor(a.distanceM / 1000)) return [];
  const splits = times.map((ms, index) => ({
    metres: 1000, seconds: splitSeconds(times, index), active: ms / 1000,
  }));
  const remaining = a.distanceM - times.length * 1000;
  const seconds = (a.activeMs - (times[times.length - 1] ?? 0)) / 1000;
  if (remaining >= 10 && seconds > 0)
    splits.push({ metres: remaining, seconds, active: a.activeMs / 1000 });
  return splits;
}

export function bestSplit(a: LocalActivity) {
  let best: { km: number; seconds: number } | undefined;
  a.splitTimesMs?.forEach((_, index, times) => {
    const seconds = splitSeconds(times, index);
    if (seconds > 0 && (!best || seconds < best.seconds)) best = { km: index + 1, seconds };
  });
  return best;
}

// Compare only against earlier eligible recordings on this device. Official
// GPS efforts are returned separately by PaceClub after verification.
export function localRecords(a: LocalActivity, activities: LocalActivity[]) {
  if (submissionProblem(a)) return [];
  const previous = activities.filter(other =>
    other.id !== a.id && other.userId === a.userId && other.type === a.type &&
    other.startedAt < a.startedAt && !submissionProblem(other));
  const records: string[] = [];
  if (previous.length && previous.every(other => a.distanceM > other.distanceM))
    records.push("Longest " + a.type);
  const best = bestSplit(a);
  if (best) {
    const earlier = previous.map(bestSplit).filter(s => s !== undefined);
    if (earlier.length && earlier.every(s => best.seconds < s.seconds))
      records.push("Fastest kilometre");
  }
  return records;
}
