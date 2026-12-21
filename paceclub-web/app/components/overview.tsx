"use client";
import { useState } from "react";
import type { ActivityType, Dashboard, Item, Notice, RemoteActivity } from "@/lib/full-types";
import {
  checked,
  db,
  date,
  Feedback,
  minutes,
  rpc,
  useAction,
  useData,
} from "./data";
import { SampleNotice, useSampleMode } from "./sample-mode";
import { Chart } from "./charts";
import { sampleActivity, WeeklyActivity } from "./weekly-activity";
import Loading from "../(member)/loading";
import { DashboardView } from "./dashboard";
export function Overview({ name }: { name: string }) {
  const q = useData(
    "overview",
    async () => ({
      dashboard: await rpc<Dashboard>("pc_dashboard"),
      recent: checked(
        await db()
          .from("activities")
          .select(
            "id,activity_type,status,started_at,source,distance_m,reported_distance_m",
          )
          .order("started_at", { ascending: false })
          .limit(5),
      ) as RemoteActivity[],
    }),
    ["activities", "reward_ledger"],
  );
  const { sample, toggle } = useSampleMode(q.data?.recent.length === 0);
  return <>
    {q.busy && !q.data ? <Loading /> : <Feedback state={q} />}
    {q.data && <DashboardView name={name} dashboard={sample ? { ...q.data.dashboard, ...sampleActivity() } : q.data.dashboard}
      recent={q.data.recent} sample={sample} onToggleSample={toggle} />}
  </>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
export function Analytics() {
  const [type, setType] = useState<ActivityType>("walk"),
    [distance, setDistance] = useState(1000),
    [insight, setInsight] = useState("");
  const a = useAction();
  const q = useData(
    "analytics-" + type,
    async () => {
      const dashboard = await rpc<Dashboard>("pc_dashboard", { p_type: type });
      // An empty category alone does not mean the account has no activity.
      const empty = !dashboard.totals.activities && !dashboard.pending &&
        checked(await db().from("activities").select("id").limit(1))?.length === 0;
      return { ...dashboard, empty };
    },
    ["activities"],
  );
  const { sample, toggle } = useSampleMode(q.data?.empty === true);
  const stats = sample ? sampleActivity() : q.data;
  const weeks = stats?.weeks || [];
  const paced = weeks.filter(w => w.pace_min_per_km != null);
  const bests = (stats?.bests || [])
    .filter((b) => b.distance_m === distance)
    .reverse();
  return (
    <>
      <PageTitle
        eyebrow="KNOW YOUR PROGRESS"
        title="Activity trends"
        text="Verified activity data, with pending sessions kept separate."
      />
      <div className="toolbar">
        <label>
          Activity type
          <select disabled={sample} value={sample ? "ride" : type} onChange={(e) => setType(e.target.value as ActivityType)}>
            <option value="walk">Walking</option>
            <option value="run">Running</option>
            <option value="ride">Cycling</option>
          </select>
        </label>
        <label>
          Personal-best distance
          <select
            value={distance}
            onChange={(e) => setDistance(Number(e.target.value))}
          >
            {[1000, 5000, 10000, 21097, 42195].map((d) => (
              <option key={d} value={d}>
                {d / 1000} km
              </option>
            ))}
          </select>
        </label>
        {toggle && <button className="secondary" onClick={toggle}>
          {sample ? "Show my data" : "Show sample data"}
        </button>}
      </div>
      {sample ? <SampleNotice /> : <Feedback state={q} />}
      {stats && (
        <>
          <WeeklyActivity key={type + sample} data={stats} />
          <div className="analytics-trends">
            {!!paced.length && <Chart
              title="Pace trend"
              unit="min / km"
              line
              points={paced
                .map((w) => ({
                  label: w.week_start,
                  value: Number(w.pace_min_per_km),
                }))}
            />}
            {!!bests.length && <Chart
              title={`Personal-best progress (${distance / 1000} km)`}
              unit="elapsed minutes"
              line
              points={bests.map((b) => ({
                label: b.started_at.slice(0, 10),
                value: Number(b.best_seconds) / 60,
              }))}
            />}
          </div>
          {!sample && !bests.length && <p className="muted">No verified GPS best for {distance / 1000} km yet.</p>}
          <p className="muted">
            Weeks use Philippine time. Moving time comes from reliable GPS
            intervals. Personal bests use elapsed time to the fixed distance
            within the first uninterrupted segment; pauses cannot improve a
            result.
          </p>
          {!sample && <section className="analytics-insight">
            <button
              disabled={a.busy}
              onClick={() =>
                void a.run(async () => {
                  const res = await fetch("/api/insights", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ type }),
                  });
                  const body = await res.json();
                  if (!res.ok) throw Error(body.error || "Summary unavailable");
                  setInsight(
                    body.text +
                      " " +
                      (body.mode === "ai"
                        ? "AI selected these checked highlights."
                        : "Calculated directly from your activity data."),
                  );
                }, "Summary ready.")
              }
            >
              Explain my progress
            </button>
            <Feedback state={a} />
            {insight && <p className="insight">{insight}</p>}
          </section>}
        </>
      )}
    </>
  );
}
export function Rewards() {
  const a = useAction();
  const q = useData(
    "rewards",
    async () => ({
      dashboard: await rpc<Dashboard>("pc_dashboard"),
      items: checked(
        await db().from("reward_items").select("*").order("price_coins"),
      ) as Item[],
      inventory: checked(
        await db().from("user_inventory").select("item_id,equipped"),
      ) as { item_id: string; equipped: boolean }[],
    }),
    ["reward_ledger", "user_inventory"],
  );
  return (
    <>
      <PageTitle
        eyebrow="A LITTLE MORE YOU"
        title="Wear your progress."
        text="Cosmetics change your look. They never increase distance, score, or captured area."
      />
      <Feedback state={q} />
      <Feedback state={a} />
      {q.data && (
        <>
          <div className="stat-grid">
            <Stat
              label="Cosmetic tokens"
              value={String(q.data.dashboard.balances.coins)}
            />
            <Stat
              label="Experience"
              value={String(q.data.dashboard.balances.xp)}
            />
            <Stat
              label="Level"
              value={String(
                1 + Math.floor(Math.max(0, q.data.dashboard.balances.xp) / 500),
              )}
            />
          </div>
          <p className="muted">
            Simulated currency only. Each verified GPS activity earns up to 200
            XP and 20 tokens; imported and practice activities earn neither.
            Completed challenge goals and reviewed competition results can add
            tokens.
          </p>
          <div className="pc-grid">
            {q.data.items.map((item) => {
              const owned = q.data!.inventory.find(
                (i) => i.item_id === item.id,
              );
              return (
                <section
                  key={item.id}
                  className={
                    "card cosmetic-card " + (owned?.equipped ? "equipped" : "")
                  }
                >
                  <div className={"cosmetic-preview " + item.type}>
                    {item.type === "avatar_frame"
                      ? "◉"
                      : item.type === "badge"
                        ? "✦"
                        : item.type === "chat_bubble"
                          ? "A good day to move."
                          : "Aa"}
                  </div>
                  <p className="eyebrow">{item.type.replace("_", " ")}</p>
                  <h2>{item.name}</h2>
                  <p>
                    {item.price_coins} tokens {owned && "· Yours"}
                  </p>
                  <button
                    disabled={a.busy}
                    onClick={() =>
                      void a.run(async () => {
                        await rpc(
                          owned ? "pc_equip_item" : "pc_buy_item",
                          owned
                            ? { p_id: item.id, p_equipped: !owned.equipped }
                            : { p_id: item.id },
                        );
                        q.reload();
                      })
                    }
                  >
                    {owned
                      ? owned.equipped
                        ? "Unequip"
                        : "Equip"
                      : "Unlock cosmetic"}
                  </button>
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
export function Notifications() {
  const a = useAction();
  const [page, setPage] = useState(0);
  const q = useData(
    "notices-" + page,
    async () =>
      checked(
        await db()
          .from("notifications")
          .select("*")
          .order("created_at", { ascending: false })
          .range(page * 30, page * 30 + 29),
      ) as Notice[],
    ["notifications"],
  );
  return (
    <>
      <PageTitle
        eyebrow="STAY IN THE LOOP"
        title="Notification"
        text="Activity decisions, challenge results, and changes in your play zones."
      />
      <Feedback state={q} />
      <Feedback state={a} />
      {q.data?.length === 0 && (
        <section className="card empty-note">You’re all caught up.</section>
      )}
      {q.data?.map((n) => (
        <section
          className={"card notification " + (!n.read_at ? "unread" : "")}
          key={n.id}
        >
          <div className="section-heading">
            <h2>{n.title}</h2>
            <span className="muted">{date(n.created_at)}</span>
          </div>
          <p>{n.body}</p>
          {!n.read_at && (
            <button
              disabled={a.busy}
              onClick={() =>
                void a.run(async () => {
                  checked(
                    await db()
                      .from("notifications")
                      .update({ read_at: new Date().toISOString() })
                      .eq("id", n.id),
                  );
                  q.reload();
                })
              }
            >
              Mark as read
            </button>
          )}
        </section>
      ))}
      <div className="actions">
        <button disabled={!page} onClick={() => setPage((p) => p - 1)}>
          Previous
        </button>
        <button
          disabled={!q.data || q.data.length < 30}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}
export function PageTitle({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text?: string;
}) {
  return (
    <header className="page-title">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {text && <p>{text}</p>}
    </header>
  );
}
