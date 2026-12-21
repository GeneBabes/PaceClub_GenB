import type { Dashboard } from "./types";

const day = 86_400_000;
const dateLabel = new Intl.DateTimeFormat("en", {
  month: "short", day: "numeric", timeZone: "UTC",
});

function totalsByWeek(rows: Dashboard["weeks"]) {
  const weeks = new Map<string, { distance: number; minutes: number; sessions: number }>();
  for (const row of rows) {
    const total = weeks.get(row.week_start) ?? { distance: 0, minutes: 0, sessions: 0 };
    total.distance += Number(row.distance_km);
    total.minutes += Number(row.active_minutes);
    total.sessions += Number(row.activities);
    weeks.set(row.week_start, total);
  }
  return weeks;
}

export function recentDistances(rows: Dashboard["weeks"]) {
  return [...totalsByWeek(rows)]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([date, total]) => ({ label: dateLabel.format(new Date(date)), value: total.distance }));
}

export function weeklySeries(rows: Dashboard["weeks"], now = Date.now()) {
  // pc_dashboard groups by Monday in Philippine time, including the current week.
  const local = new Date(now + 8 * 3_600_000);
  const monday = local.getTime() - ((local.getUTCDay() + 6) % 7) * day;
  const weeks = totalsByWeek(rows);
  return Array.from({ length: 12 }, (_, index) => {
    const start = new Date(monday - (11 - index) * 7 * day);
    const date = start.toISOString().slice(0, 10);
    const total = weeks.get(date);
    return {
      date, label: dateLabel.format(start),
      distance: total?.distance ?? 0,
      minutes: total?.minutes ?? 0,
      sessions: total?.sessions ?? 0,
    };
  });
}
