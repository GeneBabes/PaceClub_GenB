"use client";

import { useId, useState } from "react";
import type { Dashboard } from "@/lib/full-types";
import { km } from "./data";

const metrics = [
  { key: "distance_km", label: "Distance", unit: "km", digits: 2 },
  { key: "active_minutes", label: "Time", unit: "min", digits: 1 },
  { key: "activities", label: "Sessions", unit: "sessions", digits: 0 },
] as const;
const dateLabel = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });

export function weeklySeries(rows: Dashboard["weeks"], now = Date.now()) {
  // Match the Monday boundaries in pc_dashboard. Include the current partial week.
  const local = new Date(now + 8 * 3600_000);
  local.setUTCDate(local.getUTCDate() - (local.getUTCDay() + 6) % 7);
  const byDate = new Map(rows.map(row => [row.week_start, row]));
  return Array.from({ length: 12 }, (_, i) => {
    const start = new Date(local.getTime() - (11 - i) * 7 * 86400_000);
    const date = start.toISOString().slice(0, 10);
    const row = byDate.get(date);
    return {
      date, label: dateLabel.format(start),
      distance_km: Number(row?.distance_km ?? 0),
      active_minutes: Number(row?.active_minutes ?? 0),
      activities: Number(row?.activities ?? 0),
    };
  });
}

export type ActivityStats = Pick<Dashboard, "totals" | "pending" | "weeks" | "bests">;

export function sampleActivity(): ActivityStats {
  const distanceKm = 167;
  const minutes = 6 * 60 + 42;
  return {
    totals: { distance_m: distanceKm * 1000, moving_seconds: minutes * 60, activities: 1 },
    weeks: [{
      week_start: weeklySeries([]).at(-1)!.date,
      activity_type: "ride",
      distance_km: distanceKm,
      active_minutes: minutes,
      pace_min_per_km: minutes / distanceKm,
      activities: 1,
    }],
    bests: [],
    pending: 0,
  };
}

export function WeeklyActivity({ data }: { data: ActivityStats }) {
  const [metric, setMetric] = useState<typeof metrics[number]>(metrics[0]);
  const [selected, setSelected] = useState<number | null>(null);
  const weeks = weeklySeries(data.weeks);
  const active = weeks.filter(w => w.activities > 0).length;
  const values = weeks.map(w => w[metric.key]);
  const peak = Math.max(...values);
  const total = values.reduce((sum, value) => sum + value, 0);
  const format = (value: number) => value.toFixed(metric.digits) + " " + (metric.key === "activities" && value === 1 ? "session" : metric.unit);
  const summary = (i: number) => "Week of " + weeks[i].label + " \u00b7 " + format(values[i]);
  const scale = Math.max(1, Math.ceil(peak));
  const gradient = useId();
  const heights = values.map(value => 100 * (1 - value / scale));
  // Center each point in its full-height keyboard and touch target.
  const trace = heights.map((y, i) => `${i + 0.5},${y}`).join(" ");

  return (
    <>
      <div className="analytics-totals">
        <span><strong>{km(data.totals.distance_m)} km</strong> verified all time</span>
        <span><strong>{data.totals.activities}</strong> {data.totals.activities === 1 ? "verified activity" : "verified activities"}</span>
        <span><strong>{data.pending}</strong> pending or flagged across all types</span>
      </div>
      <div className="weekly-analytics">
        <section className="card">
          <div className="weekly-heading">
            <h2>Weekly activity</h2>
            <div role="group" aria-label="Weekly metric">
              {metrics.map(m => (
                <button key={m.key} className="secondary" aria-pressed={metric.key === m.key}
                  onClick={() => { setMetric(m); setSelected(null); }}>{m.label}</button>
              ))}
            </div>
          </div>
          <div className="weekly-summary" aria-live="polite">
            {selected === null ? format(total) + " \u00b7 Last 12 weeks" : summary(selected)}
          </div>
          <div className="weekly-line" role="group" aria-label={"Weekly " + metric.label.toLowerCase()}>
            <div className="weekly-axis" aria-hidden="true"><span>{scale}</span><span>0</span></div>
            <svg key={metric.key} viewBox={`0 0 ${weeks.length} 100`} preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="var(--pc-lime)" stopOpacity=".35" />
                  <stop offset="1" stopColor="var(--pc-lime)" stopOpacity=".02" />
                </linearGradient>
              </defs>
              <polygon points={`0.5,100 ${trace} ${weeks.length - 0.5},100`} fill={`url(#${gradient})`} />
              <polyline points={trace} fill="none" stroke="var(--pc-lime)" strokeWidth="2.5"
                strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {weeks.map((week, i) => (
              <button key={week.date} className="week-column" aria-label={summary(i)}
                aria-pressed={selected === i} onClick={() => setSelected(selected === i ? null : i)}>
                <span className="week-point" style={{ top: heights[i] + "%" }} />
                <span className="week-date">{week.label}</span>
              </button>
            ))}
          </div>
          <p className="muted">{active ? "Select a point to see the weekly total." : "No verified sessions in these 12 weeks."}</p>
        </section>
        <section className="card consistency">
          <h2>Consistency</h2>
          <div className="week-ring">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              {weeks.map((week, i) => (
                <circle key={week.date} cx="60" cy="60" r="52" fill="none" strokeWidth="9"
                  style={{ animationDelay: `${160 + i * 45}ms` }}
                  stroke={week.activities ? "var(--pc-lime)" : "var(--pc-border)"}
                  pathLength="360" strokeDasharray="27 333" transform={`rotate(${30 * i - 88.5} 60 60)`} />
              ))}
            </svg>
            <div><strong>{active} / 12</strong>active weeks</div>
          </div>
          <p className="muted">Each segment represents one week. Highlighted weeks have verified activity.</p>
        </section>
      </div>
    </>
  );
}
