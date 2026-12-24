import type { ActivityType, LocalActivity } from "./model";
import type { Challenge, Club } from "../full/types";

export type ActivityFilter = "All" | "Drafts" | "Queued" | "Submitted";
export const activityFilters: ActivityFilter[] = ["All", "Drafts", "Queued", "Submitted"];

export function activityFilter(value?: string): ActivityFilter {
  return activityFilters.find(filter => value === filter) ?? "All";
}

// Live sessions are always reachable via the recorder banner. A submitted
// route can still have a separate territory request waiting to go out.
export function deviceRecordings(activities: LocalActivity[]) {
  const all = activities.filter(a => a.phase === "finished");
  const groups: Record<ActivityFilter, LocalActivity[]> = { All: all, Drafts: [], Queued: [], Submitted: [] };
  for (const a of all) {
    if (a.sync === "queued" || a.territory?.status === "queued") groups.Queued.push(a);
    else if (a.sync === "draft") groups.Drafts.push(a);
    else groups.Submitted.push(a);
  }
  return groups;
}

export type StartSelection = {
  type: ActivityType;
  club: Club | null;
  challenge: Challenge | null;
};

export function eligibleChallenges(type: ActivityType, club: Club | null, joined: Challenge[], now: number) {
  return joined.filter(c => c.activity_type === type && (!c.club_id || c.club_id === club?.id) &&
    c.status === "open" && Date.parse(c.ends_at) > now);
}

export function changeSelection(selection: StartSelection, change: Partial<Pick<StartSelection, "type" | "club">>) {
  const next = { ...selection, ...change };
  if (next.type !== selection.type || next.club?.id !== selection.club?.id) next.challenge = null;
  return next;
}
