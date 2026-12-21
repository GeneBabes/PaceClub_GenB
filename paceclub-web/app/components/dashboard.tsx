"use client";
import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { Activity, ArrowRight, ArrowUpRight, Bike, Clock3, Footprints, Gift, MapPin, Smartphone, Trophy } from "lucide-react";
import type { Dashboard, RemoteActivity } from "@/lib/full-types";
import { statusLabel } from "@/lib/activities";
import { SampleNotice } from "./sample-mode";
import { weeklySeries } from "./weekly-activity";
import { Chart } from "./charts";
import { date, km } from "./data";

function CountUp({ value, distance = false }: { value: number; distance?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const final = distance ? km(value) : value.toLocaleString();
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !value || !window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches) return;
    const formatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
    const start = performance.now() + 100;
    let frame: number;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 740));
      const current = value * (1 - (1 - t) ** 3);
      node.textContent = t === 1 ? String(final) : distance ? km(current) : formatter.format(current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    tick(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [value, distance, final]);
  return <span className="count-up" aria-label={String(final)} role="img"><span aria-hidden="true" ref={ref}>{final}</span></span>;
}

export function ActivityIcon({ type }: { type: string }) {
  const Icon = type === "ride" ? Bike : type === "run" ? Activity : Footprints;
  return <Icon size={21} strokeWidth={1.8} aria-hidden="true" />;
}
export function DashboardView({ name, dashboard, recent, sample = false, onToggleSample }: {
  name: string; dashboard: Dashboard; recent: RemoteActivity[];
  sample?: boolean; onToggleSample?: () => void;
}) {
  const xp = Math.max(0, Number(dashboard.balances.xp));
  const level = 1 + Math.floor(xp / 500);
  const minutes = Math.round(Number(dashboard.totals.moving_seconds) / 60);
  const weeks = new Map<string, number>();
  for (const week of dashboard.weeks) weeks.set(week.week_start, (weeks.get(week.week_start) || 0) + Number(week.distance_km));
  const points = sample ? weeklySeries(dashboard.weeks).slice(-8).map(w => ({ label: w.date, value: w.distance_km })) : [...weeks].sort(([a], [b]) => a.localeCompare(b)).slice(-8).map(([label, value]) => ({ label, value }));
  return <>
    <header className="dashboard-heading">
      <div><p className="eyebrow">YOUR PACE, IN PERSPECTIVE</p><h1>Good to see you, {name.trim().split(/\s+/)[0] || "Athlete"}.</h1><p className="muted">Every little bit of movement adds up.</p></div>
      {onToggleSample && <button className="secondary" onClick={onToggleSample}>
        {sample ? "Show my data" : "Show sample data"}
      </button>}
    </header>
    {sample && <SampleNotice />}
    <div className="stat-grid dashboard-stats">
      <div className="stat-card"><span className="stat-icon"><MapPin size={22} aria-hidden="true" /></span><div><span>Verified distance</span><strong><CountUp value={Number(dashboard.totals.distance_m)} distance /> <small>km</small></strong><p>Across your verified activities</p></div></div>
      <div className="stat-card"><span className="stat-icon"><Clock3 size={22} aria-hidden="true" /></span><div><span>Active time</span><strong>{Math.floor(minutes / 60)}<small>h</small> {minutes % 60}<small>m</small></strong><p>Time spent moving</p></div></div>
      <div className="stat-card"><span className="stat-icon"><Activity size={22} aria-hidden="true" /></span><div><span>Activities</span><strong><CountUp value={Number(dashboard.totals.activities)} /></strong><p>Verified and counting</p></div></div>
    </div>
    <div className="dashboard-middle">
      <div className="dashboard-chart"><div className="chart-topline"><span className="eyebrow">THE BIGGER PICTURE</span><Link href="/analytics">View analytics <ArrowUpRight size={15} aria-hidden="true" /></Link></div><Chart line title="Your weeks in motion" unit="verified km" points={points} /></div>
      <section className="progress-panel" aria-labelledby="progress-heading">
        <div className="section-heading"><h2 id="progress-heading">Your progress</h2><Trophy size={22} aria-hidden="true" /></div>
        <div className="level-gauge">
          <svg viewBox="0 0 220 120" aria-hidden="true">
            <path d="M 12 110 A 98 98 0 0 1 208 110" stroke="var(--pc-border)" />
            <path d="M 12 110 A 98 98 0 0 1 208 110" stroke="var(--pc-lime)"
              pathLength="500" strokeDasharray={`${xp % 500} 500`} />
            <path d="M 26 110 A 84 84 0 0 1 194 110" stroke="var(--pc-muted)"
              strokeWidth="4" strokeDasharray="1 7" />
          </svg>
          <span className="level-label">Level {level}</span>
          <progress className="sr-only" max={500} value={xp % 500} aria-label={`Progress to level ${level + 1}`} />
        </div>
        <p className="xp-caption">{xp % 500} / 500 XP to the next level</p>
        <div className="progress-footer">
          <span className="xp-total"><CountUp value={xp} /> <span>XP total</span></span>
          <span><Gift size={18} aria-hidden="true" /> {Number(dashboard.balances.coins).toLocaleString()} tokens</span></div>
      </section>
    </div>
    <section className="card recent-card" aria-labelledby="recent-heading">
      <div className="section-heading"><div><p className="eyebrow">ONE STEP AT A TIME</p><h2 id="recent-heading">Recent activity</h2></div><Link href="/activities">View all <ArrowRight size={17} aria-hidden="true" /></Link></div>
      {sample ? (
        <Link className="recent-row" href="/analytics">
          <span className="activity-icon"><ActivityIcon type="ride" /></span>
          <div className="recent-description"><strong>Cycling</strong><span>This week | {Math.floor(minutes / 60)} h {minutes % 60} min</span></div>
          <strong className="recent-distance">{km(dashboard.totals.distance_m)} <small>km</small></strong>
          <span className="status-pill">Sample</span>
          <ArrowUpRight size={17} className="row-arrow" aria-hidden="true" />
        </Link>
      ) : !recent.length ? <div className="empty-state"><span className="empty-state-icon"><Footprints size={30} aria-hidden="true" /></span><h3>Your first step belongs here.</h3><p>Record a walk, run, or ride in PaceClub on your phone. Once uploaded, you’ll see it here.</p></div> : <div className="recent-list">
        {recent.map(activity => <Link className="recent-row" href={`/activities/${activity.id}`} key={activity.id}>
          <span className="activity-icon"><ActivityIcon type={activity.activity_type} /></span>
          <div className="recent-description"><strong>{activity.activity_type === "ride" ? "Cycling" : activity.activity_type === "run" ? "Running" : "Walking"}</strong><span>{date(activity.started_at)}</span></div>
          <strong className="recent-distance">{activity.status === "verified" ? (activity.distance_m == null ? "—" : km(activity.distance_m)) : (activity.reported_distance_m == null ? "—" : km(activity.reported_distance_m))} <small>km</small></strong>
          <span className={`status-pill ${activity.status}`}>{statusLabel(activity.status)}</span><ArrowUpRight size={17} className="row-arrow" aria-hidden="true" />
        </Link>)}
      </div>}
    </section>
    <div className="dashboard-footnotes">
      <section className="quiet-card"><span className="quiet-icon"><Smartphone size={22} aria-hidden="true" /></span><div><h3>Your next adventure starts on your phone.</h3><p>Record in the mobile app. Your route stays private until you choose what to share.</p><Link href="/activities">See your activity history <ArrowRight size={14} aria-hidden="true" /></Link></div></section>
    </div>
  </>;
}
