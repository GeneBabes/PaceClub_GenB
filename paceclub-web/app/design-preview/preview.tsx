"use client";
import { AppShell } from "../components/app-shell";
import { DashboardView } from "../components/dashboard";
import { toast } from "sonner";
import type { Dashboard, RemoteActivity } from "@/lib/full-types";
const dashboard: Dashboard = {
  totals: { distance_m: 18400, moving_seconds: 8100, activities: 5 }, pending: 1,
  balances: { xp: 620, coins: 40 }, competitive_ready: false, bests: [],
  weeks: [2.3, 4.1, 5.6, 6.4].map((distance_km, i) => ({ week_start: `2026-11-${String(2 + i * 7).padStart(2, '0')}`, activity_type: 'walk', distance_km, active_minutes: 30, pace_min_per_km: 9, activities: 1 })),
};
const recent = [
  { id: '11111111-1111-4111-8111-111111111111', activity_type: 'walk', started_at: '2026-11-21T00:12:00Z', distance_m: 3200, reported_distance_m: 3200, status: 'verified' },
  { id: '22222222-2222-4222-8222-222222222222', activity_type: 'run', started_at: '2026-11-20T09:40:00Z', distance_m: 5100, reported_distance_m: 5100, status: 'verified' },
  { id: '33333333-3333-4333-8333-333333333333', activity_type: 'ride', started_at: '2026-11-19T08:20:00Z', distance_m: null, reported_distance_m: 8600, status: 'submitted' },
] as RemoteActivity[];
export default function Preview() {
  return <AppShell preview user={{ id: 'preview', name: 'Alex Morgan', clan: 1 }}>
    <DashboardView name="Alex" dashboard={dashboard} recent={recent} />
    <div className="actions"><button className="secondary" onClick={() => toast.success('Profile updated', { description: 'This is a preview notification. No data was changed.' })}>Preview success toast</button><button className="secondary" onClick={() => toast.error('Could not save', { description: 'This is a preview error. Please try again.' })}>Preview error toast</button></div>
  </AppShell>;
}
