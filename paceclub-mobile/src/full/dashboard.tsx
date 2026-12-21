import { Link, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon, type IconName } from "../components/Icon";
import { colors, useTheme } from "../components/theme";
import { useAccountData } from "./Context";
import { recentDistances } from "./chart-data";
import { ProgressPanel, Trend } from "./charts";
import { checked, date, db, km, rpc, useData } from "./data";
import type { Dashboard, RemoteActivity } from "./types";
import { Button, Card, Feedback, Frame, H, LinkButton, P, ui } from "./ui";

const activityNames = { walk: "Walking", run: "Running", ride: "Cycling" };
const statusNames: Record<string, string> = {
  recording: "Upload in progress", paused: "Upload paused", completed: "Awaiting submission",
  submitted: "Pending verification", verified: "Verified", flagged: "Needs review", rejected: "Rejected",
};

export function useHistory(page: number, size: number) {
  const userId = useAccountData().data!.profile.id;
  return useData(
    `history-${page}-${size}`,
    async () => checked(
      await db.from("activities").select("*").eq("user_id", userId)
        .order("started_at", { ascending: false }).order("id", { ascending: false })
        .range(page * size, (page + 1) * size - 1),
    ) as RemoteActivity[],
    ["activities"],
  );
}

function Tile({ icon, color, background }: {
  icon: IconName; color?: string; background?: string;
}) {
  const { accent, tint } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: background ?? tint }]}>
      <Icon name={icon} color={color ?? accent} size={21} />
    </View>
  );
}

export function ActivitySummary({ activity: a }: { activity: RemoteActivity }) {
  const verified = a.status === "verified";
  const distance = verified ? a.distance_m : a.reported_distance_m;
  const tone = verified ? styles.verified
    : a.status === "rejected" ? ui.error
    : ["submitted", "flagged"].includes(a.status) ? null : styles.neutral;
  return (
    <View style={ui.row}>
      <Tile icon={a.activity_type} />
      <View style={styles.description}>
        <Text style={ui.label}>{activityNames[a.activity_type]}</Text>
        <Text style={ui.caption}>{date(a.started_at)}</Text>
      </View>
      <View style={styles.result}>
        <Text style={ui.label}>{distance == null ? "—" : km(distance)}</Text>
        <Text style={[ui.badge, tone, styles.status]}>{statusNames[a.status] || "Unknown status"}</Text>
      </View>
    </View>
  );
}

function Stats({ totals }: { totals: Dashboard["totals"] }) {
  const minutes = Math.round(Number(totals.moving_seconds) / 60);
  const stats = [
    { label: "Verified distance", note: "Across verified activities", value: km(totals.distance_m),
      icon: "pin" as const },
    { label: "Active time", note: "Time spent moving", value: `${Math.floor(minutes / 60)}h ${minutes % 60}m`,
      icon: "clock" as const, color: "#ffd49c", background: "#ffac451a" },
    { label: "Activities", note: "Verified and counting", value: Number(totals.activities).toLocaleString(),
      icon: "run" as const, color: "#c7baff", background: "#ab84ff1c" },
  ];
  return (
    <View style={{ gap: 10 }}>
      {stats.map(stat => (
        <View key={stat.label} style={[ui.card, ui.row, styles.stat]}>
          <Tile icon={stat.icon} color={stat.color} background={stat.background} />
          <View style={styles.description}>
            <Text style={ui.label}>{stat.label}</Text>
            <Text style={ui.caption}>{stat.note}</Text>
          </View>
          <Text style={[ui.number, styles.value]}>{stat.value}</Text>
        </View>
      ))}
    </View>
  );
}

function RecentActivities() {
  const q = useHistory(0, 5);
  const { accent } = useTheme();
  return (
    <Card>
      <View style={ui.between}>
        <View style={{ gap: 5 }}>
          <Text style={[ui.eyebrow, { color: accent }]}>ONE STEP AT A TIME</Text>
          <H>Recent activity</H>
        </View>
        <Link href="/hub/history" style={[ui.link, { color: accent }]}>View all →</Link>
      </View>
      <Feedback state={q} />
      {q.data?.length === 0 && (
        <>
          <Tile icon="walk" />
          <Text style={ui.label}>Your first step belongs here.</Text>
          <P>Record a walk, run, or ride. Once uploaded, it will appear here.</P>
        </>
      )}
      {q.data?.map(activity => (
        <Pressable key={activity.id} accessibilityRole="button"
          style={({ pressed }) => [styles.recent, pressed && ui.pressed]}
          onPress={() => router.push({
            pathname: "/hub/[section]", params: { section: "history", review: activity.id },
          })}>
          <ActivitySummary activity={activity} />
        </Pressable>
      ))}
    </Card>
  );
}

export function Home() {
  const account = useAccountData();
  const { accent } = useTheme();
  const q = useData("dashboard", () => rpc<Dashboard>("pc_dashboard"), ["activities", "reward_ledger"]);
  const name = account.data?.profile.display_name.trim().split(/\s+/)[0] || "Athlete";
  return (
    <Frame title={`Good to see you, ${name}.`} subtitle="Every little bit of movement adds up.">
      <Button onPress={() => router.push("/record")}>Record a walk, run, or ride ↗</Button>
      <Feedback state={q} />
      {q.data && (
        <>
          <Stats totals={q.data.totals} />
          <Card>
            <View style={ui.between}>
              <Text style={[ui.eyebrow, { color: accent }]}>THE BIGGER PICTURE</Text>
              <Link href="/hub/analytics" style={[ui.link, { color: accent }]}>View analytics ↗</Link>
            </View>
            <H>Your weeks in motion</H>
            <Trend unit="verified km" points={recentDistances(q.data.weeks)} />
          </Card>
          <ProgressPanel balances={q.data.balances} />
        </>
      )}
      <RecentActivities />
      <Card>
        <H>On this phone</H>
        <P>Your GPS route stays private. Choose what to share after verification.</P>
        <Button secondary onPress={() => router.push("/activities")}>Saved activities & uploads</Button>
      </Card>
      {q.data && (
        <Card>
          <P>{q.data.competitive_ready
            ? "Competitive play is unlocked."
            : "Ranked play unlocks after the tutorial and three verified GPS activities across two Philippine dates."}</P>
          <LinkButton section="play" label="Find your next goal" />
          <LinkButton section="community" label="See your community" />
        </Card>
      )}
      {["admin", "moderator"].includes(account.data?.role || "") && (
        <LinkButton section="moderation" label="Moderation desk" />
      )}
    </Frame>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center",
    borderColor: colors.border, borderWidth: 1,
  },
  stat: { padding: 15 },
  value: { fontSize: 27, letterSpacing: -0.8, marginLeft: "auto", maxWidth: "100%" },
  description: { flexGrow: 1, flexBasis: 100, gap: 3 },
  recent: { paddingTop: 14, borderTopWidth: 1, borderColor: colors.border },
  result: { alignItems: "flex-end", gap: 4, marginLeft: "auto" },
  status: { alignSelf: "flex-end", fontSize: 11 },
  verified: { color: colors.success, backgroundColor: "#45dd8c1a" },
  neutral: { color: colors.muted, backgroundColor: colors.light },
});
