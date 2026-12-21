import { RemoteReview } from "./moderation";
import { useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Trend, WeeklyActivity } from "./charts";
import { ActivitySummary, useHistory } from "./dashboard";
import { checked, db, date, km, rpc, useAction, useData } from "./data";
import { useAccountData } from "./Context";
import {
  Button,
  Card,
  Choices,
  Feedback,
  Frame,
  H,
  P,
  ui,
} from "./ui";
import type { Dashboard, Item, Notice } from "./types";
import { enablePush, disablePush } from "./push";
export function Analytics() {
  const [type, setType] = useState("walk"),
    [distance, setDistance] = useState("1000"),
    [insight, setInsight] = useState<{ type: string; text: string }>();
  const q = useData(
      "analytics-" + type,
      () => rpc<Dashboard>("pc_dashboard", { p_type: type }),
      ["activities"],
    ),
    a = useAction();
  const pace = q.data?.weeks.filter(w => w.pace_min_per_km != null) ?? [];
  const bests = q.data?.bests.filter(b => b.distance_m === Number(distance)).reverse() ?? [];
  return (
    <Frame title="Activity trends" subtitle="Verified activity data, with pending sessions kept separate.">
      <Choices
        label="Activity type"
        value={type}
        onChange={setType}
        options={[
          { id: "walk", label: "Walking" },
          { id: "run", label: "Running" },
          { id: "ride", label: "Cycling" },
        ]}
      />
      <Choices
        label="Personal-best distance"
        value={distance}
        onChange={setDistance}
        options={[1000, 5000, 10000, 21097, 42195].map((d) => ({
          id: String(d),
          label: d / 1000 + " km",
        }))}
      />
      <Feedback state={q} />
      {q.data && (
        <>
          <View style={ui.row}>
            <Text style={ui.label}>{km(q.data.totals.distance_m)} verified all time</Text>
            <P>{q.data.totals.activities} verified {q.data.totals.activities === 1 ? "activity" : "activities"}</P>
            <P>{q.data.pending} pending or flagged across all types</P>
          </View>
          <WeeklyActivity key={type} data={q.data} />
          {pace.length > 0 && (
            <Card>
              <H>Pace trend</H>
              <Trend key={type} unit="min/km" points={pace.map(w => ({
                label: w.week_start, value: Number(w.pace_min_per_km),
              }))} />
            </Card>
          )}
          {bests.length ? (
            <Card>
              <H>Personal-best progress ({Number(distance) / 1000} km)</H>
              <Trend key={type + distance} unit="elapsed minutes" points={bests.map(b => ({
                label: date(b.started_at), value: Number(b.best_seconds) / 60,
              }))} />
            </Card>
          ) : <P>No verified GPS best for {Number(distance) / 1000} km yet.</P>}
          <P>Imports count toward personal totals. Practice sessions are excluded.</P>
          <P>
            Weeks use Philippine time. Personal bests use GPS elapsed time to a
            fixed distance in the first uninterrupted segment.
          </P>
          <Button
            disabled={a.busy}
            onPress={() =>
              void a.run(async () => {
                const url = process.env.EXPO_PUBLIC_WEB_URL;
                if (!url) {
                  setInsight({
                    type,
                    text: `You have ${q.data!.totals.activities} verified activities and ${km(q.data!.totals.distance_m)} recorded for ${type}. Keep choosing a pace that fits your day.`,
                  });
                  return;
                }
                const auth = await db.auth.getSession();
                if (auth.error) throw auth.error;
                const session = auth.data.session;
                if (!session) throw Error("Sign in again.");
                const res = await fetch(
                  url.replace(/\/$/, "") + "/api/insights",
                  {
                    method: "POST",
                    headers: {
                      Authorization: "Bearer " + session.access_token,
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ type }),
                  },
                );
                const body = await res.json();
                if (!res.ok) throw Error(body.error || "Summary unavailable");
                setInsight({
                  type,
                  text: body.text + " " + (body.mode === "ai"
                    ? "AI selected these checked highlights."
                    : "Calculated from your activity data."),
                });
              })
            }
          >
            Explain my progress
          </Button>
          <Feedback state={a} />
          {insight?.type === type && <P note>{insight.text}</P>}
        </>
      )}
    </Frame>
  );
}
export function Rewards() {
  const account = useAccountData(),
    a = useAction(),
    q = useData(
      "rewards",
      async () => ({
        dashboard: await rpc<Dashboard>("pc_dashboard"),
        items: checked(
          await db.from("reward_items").select("*").order("price_coins"),
        ) as Item[],
        inventory: checked(
          await db.from("user_inventory").select("item_id,equipped"),
        ) as { item_id: string; equipped: boolean }[],
      }),
      ["reward_ledger", "user_inventory"],
    );
  return (
    <Frame
      title="Wear your progress."
      subtitle="Cosmetics never change scores, distance, or territory."
    >
      <Feedback state={q} />
      <Feedback state={a} />
      {q.data && (
        <>
          <P note>
            {q.data.dashboard.balances.coins} cosmetic tokens ·{" "}
            {q.data.dashboard.balances.xp} XP. These tokens have no cash value.
          </P>
          {q.data.items.map((i) => {
            const owned = q.data!.inventory.find((x) => x.item_id === i.id);
            return (
              <Card key={i.id} highlighted={owned?.equipped}>
                <H>{i.name}</H>
                <P>
                  {i.type.replace("_", " ")} · {i.price_coins} tokens
                </P>
                <Button
                  disabled={a.busy}
                  secondary={!!owned}
                  onPress={() =>
                    void a.run(async () => {
                      await rpc(
                        owned ? "pc_equip_item" : "pc_buy_item",
                        owned
                          ? { p_id: i.id, p_equipped: !owned.equipped }
                          : { p_id: i.id },
                      );
                      q.reload();
                      account.reload();
                    })
                  }
                >
                  {owned ? (owned.equipped ? "Unequip" : "Equip") : "Buy"}
                </Button>
              </Card>
            );
          })}
        </>
      )}
    </Frame>
  );
}
export function Notifications() {
  const account = useAccountData(),
    a = useAction(),
    [page, setPage] = useState(0);
  const q = useData(
    "inbox-" + page,
    async () =>
      checked(
        await db
          .from("notifications")
          .select("*")
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(page * 30, page * 30 + 29),
      ) as Notice[],
    ["notifications"],
  );
  return (
    <Frame title="Notifications" subtitle="Activity decisions, challenge results, and changes in your play zones.">
      <Card>
        <H>Phone notifications</H>
        <P>
          Opt in to updates on this device. Delivery needs your project’s
          configured push credentials and running notification worker.
        </P>
        <Button
          disabled={a.busy}
          onPress={() =>
            void a.run(
              () => enablePush(account.data!.profile.id),
              "Phone notifications enabled.",
            )
          }
        >
          Enable push
        </Button>
        <Button
          secondary
          disabled={a.busy}
          onPress={() =>
            void a.run(
              () => disablePush(account.data!.profile.id),
              "Push disabled for this device.",
            )
          }
        >
          Disable push
        </Button>
      </Card>
      <Feedback state={q} />
      <Feedback state={a} />
      {q.data?.map((n) => (
        <Card key={n.id} highlighted={!n.read_at}>
          <H>{n.title}</H>
          <P>{n.body}</P>
          <P>
            {date(n.created_at)} · {n.read_at ? "Read" : "Unread"}
          </P>
          {!n.read_at && (
            <Button
              secondary
              disabled={a.busy}
              onPress={() =>
                void a.run(async () => {
                  checked(
                    await db
                      .from("notifications")
                      .update({ read_at: new Date().toISOString() })
                      .eq("id", n.id),
                  );
                  q.reload();
                })
              }
            >
              Mark read
            </Button>
          )}
        </Card>
      ))}
      {q.data?.length === 0 && <P>No notifications yet.</P>}
      <View style={ui.row}>
        <Button
          secondary
          disabled={!page}
          onPress={() => setPage((p) => p - 1)}
        >
          Newer
        </Button>
        <Button
          secondary
          disabled={!q.data || q.data.length < 30}
          onPress={() => setPage((p) => p + 1)}
        >
          Older
        </Button>
      </View>
    </Frame>
  );
}
export function History() {
  const { review } = useLocalSearchParams<{ review?: string }>();
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(review ?? "");
  const q = useHistory(page, 20);
  return (
    <Frame title="Every route. A little progress." subtitle="Activities you send from your phone appear here. Your route details stay in your account.">
      <Button secondary onPress={() => router.push("/activities")}>
        Local recordings & pending uploads
      </Button>
      <Feedback state={q} />
      {q.data?.map((x) => (
        <Card key={x.id}>
          <ActivitySummary activity={x} />
          <Text style={ui.caption}>{x.source.toUpperCase()}</Text>
          {selected !== x.id && !!x.verification_note && <P>{x.verification_note}</P>}
          <Button
            secondary
            onPress={() => setSelected(selected === x.id ? "" : x.id)}
          >
            {selected === x.id ? "Close review" : "Review & appeal"}
          </Button>
          {selected === x.id && <RemoteReview activity={x} />}
        </Card>
      ))}
      {q.data?.length === 0 && (
        <P>Your uploaded activities will appear here.</P>
      )}
      <View style={ui.row}>
        <Button
          secondary
          disabled={!page}
          onPress={() => setPage((p) => p - 1)}
        >
          Newer
        </Button>
        <Button
          secondary
          disabled={!q.data || q.data.length < 20}
          onPress={() => setPage((p) => p + 1)}
        >
          Older
        </Button>
      </View>
    </Frame>
  );
}
