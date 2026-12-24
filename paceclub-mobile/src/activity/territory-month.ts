export type Tier = { min_m2: number; tokens: number; xp: number };
export type TerritoryMonth = {
  month_start: string;
  server_now: string;
  reset_at: string;
  tiers: Tier[];
  history: { month_start: string; area_m2: number; tokens: number; xp: number }[];
};

// The server supplies the ordered tiers and the exact cutoff instant.
// Keep fractional land until after the comparison, just like the ledger.
export function projection(tiers: Tier[], area: number) {
  const index = tiers.findIndex(t => t.min_m2 > area);
  const next = tiers[index];
  const current = tiers[(index < 0 ? tiers.length : index) - 1];
  const base = current?.min_m2 ?? 0;
  return {
    current, next,
    remaining: next ? Math.ceil(next.min_m2 - area) : 0,
    progress: next ? (area - base) / (next.min_m2 - base) : 1,
  };
}

export function timeToReset(month: TerritoryMonth, elapsedMs: number) {
  const span = Date.parse(month.reset_at) - Date.parse(month.server_now);
  return Math.max(0, Math.ceil((span - Math.max(0, elapsedMs)) / 1000));
}

export function countdown(seconds: number) {
  if (!seconds) return "Refreshing…";
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds / 3600) % 24;
  const minutes = Math.floor(seconds / 60) % 60;
  if (days) return days + "d " + hours + "h " + minutes + "m";
  return [hours, minutes, seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
}

export function monthName(monthStart: string) {
  return new Date(monthStart + "T00:00:00Z").toLocaleDateString("en-PH", {
    month: "long", year: "numeric", timeZone: "UTC",
  });
}
