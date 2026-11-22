"use client";
import Link from "next/link";
import { Activity, ArrowRight, ArrowUpRight, Bike, Check, Clock3, Footprints, Gift, MapPin, Smartphone, Trophy } from "lucide-react";
import type { Dashboard, RemoteActivity } from "@/lib/full-types";
import { statusLabel } from "@/lib/activities";
import { Chart } from "./charts";
import { date, km } from "./data";

export function ActivityIcon({ type }: { type: string }) {
  const Icon = type === "ride" ? Bike : type === "run" ? Activity : Footprints;
  return <Icon size={21} strokeWidth={1.8} aria-hidden="true" />;
}
export function DashboardView({ name, dashboard, recent }: { name: string; dashboard: Dashboard; recent: RemoteActivity[] }) {
  const xp = Math.max(0, Number(dashboard.balances.xp));
  const level = 1 + Math.floor(xp / 500);
  const minutes = Math.round(Number(dashboard.totals.moving_seconds) / 60);
  const weeks = new Map<string, number>();
  for (const week of dashboard.weeks) weeks.set(week.week_start, (weeks.get(week.week_start) || 0) + Number(week.distance_km));
  const points = [...weeks].sort(([a], [b]) => a.localeCompare(b)).slice(-8).map(([label, value]) => ({ label, value }));
  return <>
    <header className="dashboard-heading">
      <div><p className="eyebrow">YOUR PACE, IN PERSPECTIVE</p><h1>Good to see you, {name.trim().split(/\s+/)[0] || "Athlete"}.</h1><p className="muted">Every little bit of movement adds up.</p></div>
      <Link className="primary-link" href="/play">Explore challenges <ArrowUpRight size={18} aria-hidden="true" /></Link>
    </header>
    <div className="stat-grid dashboard-stats">
      <div className="stat-card"><span className="stat-icon"><MapPin size={22} aria-hidden="true" /></span><div><span>Verified distance</span><strong>{km(dashboard.totals.distance_m)} <small>km</small></strong><p>Across your verified activities</p></div></div>
      <div className="stat-card"><span className="stat-icon"><Clock3 size={22} aria-hidden="true" /></span><div><span>Active time</span><strong>{Math.floor(minutes / 60)}<small>h</small> {minutes % 60}<small>m</small></strong><p>Time spent moving</p></div></div>
      <div className="stat-card"><span className="stat-icon"><Activity size={22} aria-hidden="true" /></span><div><span>Activities</span><strong>{Number(dashboard.totals.activities).toLocaleString()}</strong><p>Verified and counting</p></div></div>
    </div>
    <div className="dashboard-middle">
      <div className="dashboard-chart"><div className="chart-topline"><span className="eyebrow">THE BIGGER PICTURE</span><Link href="/analytics">View analytics <ArrowUpRight size={15} aria-hidden="true" /></Link></div><Chart title="Your weeks in motion" unit="verified km" points={points} /></div>
      <section className="progress-panel" aria-labelledby="progress-heading">
        <div className="section-heading"><h2 id="progress-heading">Your progress</h2><Trophy size={22} aria-hidden="true" /></div>
        <span className="level-label">Level {level}</span>
        <p className="xp-total">{xp.toLocaleString()} <span>XP total</span></p>
        <progress className="xp-progress" max={500} value={xp % 500} aria-label={`Progress to level ${level + 1}`} />
        <p className="xp-caption">{xp % 500} / 500 XP to the next level</p>
        <div className="progress-footer"><span><Gift size={18} aria-hidden="true" /> {Number(dashboard.balances.coins).toLocaleString()} tokens</span><Link href="/rewards">Rewards <ArrowUpRight size={16} aria-hidden="true" /></Link></div>
      </section>
    </div>
    <section className="card recent-card" aria-labelledby="recent-heading">
      <div className="section-heading"><div><p className="eyebrow">ONE STEP AT A TIME</p><h2 id="recent-heading">Recent activity</h2></div><Link href="/activities">View all <ArrowRight size={17} aria-hidden="true" /></Link></div>
      {!recent.length ? <div className="empty-state"><span className="empty-state-icon"><Footprints size={30} aria-hidden="true" /></span><h3>Your first step belongs here.</h3><p>Record a walk, run, or ride in PaceClub on your phone. Once uploaded, you’ll see it here.</p><Link href="/import" className="secondary-link">Import a GPX activity <ArrowUpRight size={16} aria-hidden="true" /></Link></div> : <div className="recent-list">
        {recent.map(activity => <Link className="recent-row" href={`/activities/${activity.id}`} key={activity.id}>
          <span className="activity-icon"><ActivityIcon type={activity.activity_type} /></span>
          <div className="recent-description"><strong>{activity.activity_type === "ride" ? "Cycling" : activity.activity_type === "run" ? "Running" : "Walking"}</strong><span>{date(activity.started_at)}</span></div>
          <strong className="recent-distance">{activity.status === "verified" ? (activity.distance_m == null ? "—" : km(activity.distance_m)) : (activity.reported_distance_m == null ? "—" : km(activity.reported_distance_m))} <small>km</small></strong>
          <span className={`status-pill ${activity.status}`}>{statusLabel(activity.status)}</span><ArrowUpRight size={17} className="row-arrow" aria-hidden="true" />
        </Link>)}
      </div>}
    </section>
    <div className="dashboard-footnotes grid gap-4 md:grid-cols-2">
      <section className="quiet-card"><span className="quiet-icon"><Smartphone size={22} aria-hidden="true" /></span><div><h3>Your next adventure starts on your phone.</h3><p>Record in the mobile app. Your route stays private until you choose what to share.</p><Link href="/activities">See your activity history <ArrowRight size={14} aria-hidden="true" /></Link></div></section>
      <section className="quiet-card"><span className="quiet-icon">{dashboard.competitive_ready ? <Check size={22} aria-hidden="true" /> : <Trophy size={22} aria-hidden="true" />}</span><div><h3>{dashboard.competitive_ready ? "You’re ready for competitive play." : "Build your way to competitive play."}</h3><p>{dashboard.competitive_ready ? "Find a challenge that fits your pace and join before your next activity." : "Complete the tutorial and three verified GPS activities across two Philippine dates. Personal quests are available now."}</p><Link href="/play">Find your next goal <ArrowRight size={14} aria-hidden="true" /></Link></div></section>
    </div>
  </>;
}
