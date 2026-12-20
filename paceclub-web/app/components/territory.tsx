"use client";
import Link from "next/link";
import { useState } from "react";
import type { RemoteActivity, Territory, Zone } from "@/lib/full-types";
import { checked, db, date, Feedback, rpc, useAction, useData } from "./data";
import { PageTitle } from "./overview";
import { ActivityMap } from "./activity-map";
type Claim = {
  id: string;
  user_id: string;
  activity_id: string;
  status: string;
  area_m2: number | null;
  decision_note: string | null;
  created_at: string;
};
export function Territories({
  userId,
  role,
}: {
  userId: string;
  role: string;
}) {
  const a = useAction();
  const q = useData(
    "zones",
    async () => ({
      zones: checked(
        await db()
          .from("play_zones")
          .select("*")
          .eq("is_active", true)
          .order("name"),
      ) as Zone[],
      activities: checked(
        await db()
          .from("activities")
          .select("id,activity_type,started_at,sensor_summary")
          .eq("user_id", userId)
          .eq("status", "verified")
          .eq("source", "gps")
          .in("activity_type", ["walk", "run"])
          .order("started_at", { ascending: false })
          .limit(100),
      ) as (Pick<RemoteActivity, "id" | "activity_type" | "started_at"> & {
        sensor_summary: Record<string, unknown> | null;
      })[],
      ready: await rpc<boolean>("pc_competitive_ready"),
    }),
    ["activities", "territories"],
  );
  const [selected, setSelected] = useState("");
  const [zoneFormMounted, setZoneFormMounted] = useState(false);
  const [activityId, setActivityId] = useState("");
  const activity = q.data?.activities.find((item) => item.id === activityId);
  const zone = q.data?.zones.find((z) => z.id === selected) || q.data?.zones[0];
  const details = useData(
    "territory-" + (zone?.id || ""),
    async () =>
      zone
        ? {
            territories: checked(
              await db().from("territories").select("*").eq("zone_id", zone.id),
            ) as Territory[],
            board: await rpc<
              {
                owner_id: string;
                display_name: string;
                area_m2: number;
                position: number;
              }[]
            >("pc_territory_board", { p_zone: zone.id }),
            claims: checked(
              await db()
                .from("territory_claims")
                .select("*")
                .eq("zone_id", zone.id)
                .order("created_at", { ascending: false })
                .limit(50),
            ) as Claim[],
          }
        : { territories: [], board: [], claims: [] },
    ["territories"],
  );
  return (
    <>
      <PageTitle
        eyebrow="EXPLORE A LITTLE FURTHER"
        title="Make a loop. Make your mark."
        text="Walk or run a continuous loop inside an approved zone. Ownership changes only after server validation."
      />
      <p className="soft-note">
        One simple loop, accurate GPS, no paused or missing segments. Finish
        within 15 metres of the start and enclose at least 100 m². Later
        accepted claims take only their overlap. Current owned area determines
        the leaderboard. These maps are for gameplay, not navigation.
      </p>
      <Feedback state={q} />
      <Feedback state={details} />
      <Feedback state={a} />
      {q.data && (
        <section className="card">
          <h2>Activity map</h2>
          <label>
            Verified GPS walk or run
            <select
              form="claim-loop"
              name="activity"
              required
              value={activity?.id ?? ""}
              onChange={(event) => setActivityId(event.target.value)}
            >
              <option value="">Choose your loop</option>
              {q.data.activities.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.activity_type} · {date(item.started_at)}
                </option>
              ))}
            </select>
          </label>
          {!zone && activity ? (
            <ActivityMap activity={activity} userId={userId} />
          ) : !activity && (
            <p className="muted">
              {q.data.activities.length
                ? "Choose an activity to preview its route. The map provider receives requests for the area you view."
                : "Your verified GPS walks and runs will appear here."}
            </p>
          )}
        </section>
      )}
      {role === "admin" && (
        <details
          className="card"
          onToggle={(event) => {
            // Mount on first open and keep drafts when the panel closes.
            if (event.currentTarget.open) setZoneFormMounted(true);
          }}
        >
          <summary>Approve a new play zone</summary>
          {zoneFormMounted && <ZoneForm reload={q.reload} />}
        </details>
      )}
      {!q.data?.zones.length && !q.busy ? (
        <section className="card empty-note">
          No approved play zones yet. An administrator must add a campus or park
          boundary before territory play.
        </section>
      ) : (
        zone && (
          <>
            <div className="toolbar">
              <label>
                Play zone
                <select
                  value={zone.id}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {q.data?.zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name} · {z.season_key}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <section className="card">
              <div className="section-heading">
                <h2>{zone.name}</h2>
                <span className="tag">{zone.season_key}</span>
              </div>
              <ActivityMap
                activity={activity}
                zone={zone}
                userId={userId}
                territories={details.data?.territories}
                board={details.data?.board}
              />
              <p className="muted">
                Green outlines mark your territory, amber outlines mark other members’ territory, and dark green marks the play zone.
              </p>
            </section>
            <div className="pc-grid">
              <section className="card">
                <h2>Submit a loop</h2>
                <form
                  id="claim-loop"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void a.run(async () => {
                      await rpc("pc_claim_territory", {
                        p_activity: f.get("activity"),
                        p_zone: zone.id,
                      });
                      details.reload();
                    }, "Loop evaluated. Read its decision below.");
                  }}
                >
                  <p>{activity
                    ? `${activity.activity_type} · ${date(activity.started_at)} in ${zone.name}`
                    : "Choose a loop in the activity map above."}</p>
                  <button disabled={!activity || a.busy || !q.data?.ready}>
                    Check and claim
                  </button>
                  {!q.data?.ready && (
                    <p className="muted">
                      Finish the tutorial and three verified GPS activities
                      across two days first.
                    </p>
                  )}
                </form>
              </section>
              <section className="card">
                <h2>Current owned area</h2>
                {!details.data?.board.length ? (
                  <p className="muted">
                    The first accepted loop will appear here.
                  </p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Member</th>
                        <th>m²</th>
                      </tr>
                    </thead>
                    <tbody>
                      {details.data.board.map((b) => (
                        <tr key={b.owner_id}>
                          <td>{b.position}</td>
                          <td>{b.display_name}</td>
                          <td>{Number(b.area_m2).toFixed(0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </div>
            <section className="card">
              <h2>{role === "athlete" ? "Your claims" : "Claim review"}</h2>
              {details.data?.claims.map((c) => (
                <div className="list-row" key={c.id}>
                  <div>
                    <strong>
                      {c.status}{" "}
                      {c.area_m2
                        ? "· " + Number(c.area_m2).toFixed(0) + " m²"
                        : ""}
                    </strong>
                    <p>{c.decision_note}</p>
                    <small>{date(c.created_at)}</small>
                    {role !== "athlete" &&
                      c.status === "accepted" &&
                      c.user_id !== userId && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const f = new FormData(e.currentTarget);
                            if (
                              window.confirm(
                                "Reverse this claim and recalculate ownership?",
                              )
                            )
                              void a.run(async () => {
                                await rpc("pc_reverse_claim", {
                                  p_id: c.id,
                                  p_note: f.get("note"),
                                });
                                details.reload();
                              }, "Claim reversed; ownership replayed.");
                          }}
                        >
                          <label>
                            Review explanation
                            <input
                              name="note"
                              minLength={3}
                              maxLength={2000}
                              required
                            />
                          </label>
                          <button className="danger" disabled={a.busy}>
                            Reverse claim
                          </button>
                        </form>
                      )}
                  </div>
                  <Link href={`/activities/${c.activity_id}`}>Activity</Link>
                </div>
              ))}
            </section>
            {role === "admin" && (
              <details className="card">
                <summary>Start a new season</summary>
                <p>
                  Archives this zone’s leaderboard and creates a new empty
                  season with the same approved boundary.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    if (
                      window.confirm(
                        "Archive the current zone season and start a new one?",
                      )
                    )
                      void a.run(async () => {
                        const id = await rpc<string>("pc_new_zone_season", {
                          p_id: zone.id,
                          p_season: f.get("season"),
                        });
                        setSelected(id);
                        q.reload();
                      }, "New season created.");
                  }}
                >
                  <label>
                    Season name
                    <input name="season" required maxLength={40} />
                  </label>
                  <button disabled={a.busy}>Start season</button>
                </form>
              </details>
            )}
          </>
        )
      )}
    </>
  );
}
function ZoneForm({ reload }: { reload: () => void }) {
  const a = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const w = Number(f.get("west")),
          east = Number(f.get("east")),
          s = Number(f.get("south")),
          n = Number(f.get("north"));
        void a.run(async () => {
          if (w >= east || s >= n)
            throw Error("West must be west of East, and South below North.");
          await rpc("pc_create_zone", {
            p_name: f.get("name"),
            p_season: f.get("season"),
            p_boundary: {
              type: "Polygon",
              coordinates: [
                [
                  [w, s],
                  [east, s],
                  [east, n],
                  [w, n],
                  [w, s],
                ],
              ],
            },
          });
          reload();
        }, "Approved play zone created.");
      }}
    >
      <p>
        Add a rectangle inside an approved campus or park. Check the actual
        boundary before publishing; do not include homes or restricted land. Use
        longitude for west/east and latitude for south/north.
      </p>
      <label>
        Zone name
        <input name="name" required minLength={3} maxLength={100} />
      </label>
      <label>
        Season
        <input name="season" defaultValue="Season 1" maxLength={40} required />
      </label>
      <div className="pc-grid">
        {["west", "east", "south", "north"].map((side) => (
          <label key={side}>
            {side}
            <input type="number" step="any" name={side} required />
          </label>
        ))}
      </div>
      <button disabled={a.busy}>Approve zone</button>
      <Feedback state={a} />
    </form>
  );
}
