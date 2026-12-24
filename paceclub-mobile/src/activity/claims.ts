import type { SupabaseClient } from "@supabase/supabase-js";
import type { LoopRange } from "./loops";
import { submissionProblem, type LocalActivity } from "./model";

export type Claim = {
  ranges: LoopRange[];
  status: "queued" | "accepted" | "blocked" | "rejected" | "reversed" | "expired";
  note?: string;
  area?: number;
  count?: number;
};

export function queueClaim(a: LocalActivity, ranges: LoopRange[]): LocalActivity {
  const problem = submissionProblem(a);
  if (problem) throw Error(problem);
  if (a.type === "ride" || !ranges.length) throw Error("Choose a walking or running loop.");
  if (a.territory && a.territory.status !== "blocked" && a.territory.status !== "rejected")
    throw Error("This claim was already submitted.");
  let previous = -1;
  for (const [start, end] of ranges) {
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= previous ||
        end - start < 3 || end >= a.pointCount) throw Error("Check the selected loops.");
    previous = end;
  }
  return {
    ...a, sync: a.sync === "draft" ? "queued" : a.sync,
    territory: { ranges, status: "queued" },
  };
}

export async function sendClaim(client: SupabaseClient, a: LocalActivity): Promise<Claim> {
  const claim = a.territory;
  if (!claim || claim.status !== "queued" || a.sync !== "synced" || a.type === "ride" || a.phase !== "finished")
    throw Error("Finish the activity upload before claiming.");
  const auth = await client.auth.getUser();
  if (auth.error || auth.data.user?.id !== a.userId) throw Error("Sign in to the recording account.");
  const { data, error } = await client.rpc("pc_claim_loops", { p_activity: a.id, p_loops: claim.ranges });
  if (error) {
    if (error.code === "PT410") return { ...claim, status: "expired", note: error.message };
    // No network or a lost response: retain the durable request for retry.
    if (!error.code || error.code.startsWith("08") || error.code.startsWith("PGRST0"))
      throw Error(error.message);
    return { ...claim, status: "blocked", note: error.code === "PGRST202"
      ? "Open territory is not available on this server yet. Your activity is saved. Retry after the update."
      : error.message };
  }
  if (!data || !["accepted", "blocked", "rejected", "reversed"].includes(data.status))
    throw Error("Waiting for a claim decision.");
  return { ranges: data.ranges ?? claim.ranges, status: data.status, note: data.note, area: data.area, count: data.count };
}
