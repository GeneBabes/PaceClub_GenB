import { useCallback, useRef } from "react";
import { Link, router, useFocusEffect } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { deviceRecordings, type ActivityFilter } from "../activity/device";
import { activityTitle } from "../activity/summary";
import { activityLabel, Button, Screen, ui } from "../components/ActivityUI";
import { Icon, type IconName } from "../components/Icon";
import { TopBar } from "../components/Navigation";
import { SavedRecording } from "../components/SavedRecording";
import { RecorderMessage, StartPanel } from "../components/StartPanel";
import { colors, useTheme } from "../components/theme";
import { useRecorder } from "../providers/RecorderProvider";
import { useAccountData } from "./Context";
import { checked, date, db, km, useData } from "./data";
import type { RemoteActivity } from "./types";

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

const shortcuts = [
  ["territory", "Territory", "flag"],
  ["play", "Challenges", "trophy"],
  ["community", "Community", "community"],
] as const;

export function Home() {
  const account = useAccountData();
  const r = useRecorder();
  const { accent } = useTheme();
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));
  const name = account.data?.profile.display_name.trim().split(/\s+/)[0] || "Athlete";
  const groups = deviceRecordings(r.activities);
  const queued = groups.Queued.length;
  const drafts = groups.Drafts.length;
  function openSaved(filter: ActivityFilter) {
    router.push({ pathname: "/activities", params: { filter } });
  }
  return (
    <Screen full recorder header={<TopBar section="home" />}>
      <View style={{ gap: 5 }}>
        <Text style={[ui.eyebrow, { color: accent }]}>{r.activity ? "CURRENT ACTIVITY" : "GPS RECORDER"}</Text>
        <Text accessibilityRole="header" style={ui.title} adjustsFontSizeToFit numberOfLines={1}>
          {r.activity ? activityTitle(r.activity) : "Ready, " + name + "?"}
        </Text>
      </View>
      <RecorderMessage />
      {r.activity ? (
        <View style={ui.card}>
          <View style={ui.row}>
            <Tile icon={r.activity.type} />
            <View style={styles.description}>
              <Text style={ui.label}>{activityLabel(r.activity)} · {km(r.activity.distanceM)}</Text>
              <Text style={ui.caption}>Started {date(new Date(r.activity.startedAt).toISOString())}</Text>
            </View>
          </View>
          <Button onPress={() => router.navigate("/record")}>Return to recorder</Button>
        </View>
      ) : (
        <StartPanel onStarted={() => { if (focused.current) router.navigate("/record"); }} />
      )}
      {(!!queued || !!drafts) && (
        <View style={styles.queue}>
          {!!drafts && <Pressable accessibilityRole="button" onPress={() => openSaved("Drafts")}
            style={({ pressed }) => [styles.action, pressed && ui.pressed]}>
            <Icon name="phone" color={accent} size={20} />
            <Text style={[ui.label, styles.flex]}>{drafts} {drafts === 1 ? "draft" : "drafts"} to review</Text>
            <Icon name="chevron" color={accent} size={16} />
          </Pressable>}
          {!!queued && <Pressable accessibilityRole="button" onPress={() => openSaved("Queued")}
            style={({ pressed }) => [styles.action, pressed && ui.pressed]}>
            <Icon name="refresh" color={colors.warning} size={20} />
            <Text style={[ui.label, styles.flex]}>{r.syncing ? "Syncing" : "Waiting to sync"} · {queued}</Text>
            <Icon name="chevron" color={colors.warning} size={16} />
          </Pressable>}
        </View>
      )}
      <View style={styles.shortcuts}>
        {shortcuts.map(([section, label, icon]) => (
          <Pressable key={section} accessibilityRole="button"
            onPress={() => router.push({ pathname: "/hub/[section]", params: { section } })}
            style={({ pressed }) => [styles.shortcut, pressed && ui.pressed]}>
            <Icon name={icon} color={accent} size={21} />
            <Text style={ui.label} adjustsFontSizeToFit numberOfLines={1}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <View>
        <View style={ui.between}>
          <Text style={ui.heading}>Recent recordings</Text>
          <Link href="/activities" style={[ui.link, { color: accent }]}>View all</Link>
        </View>
        {groups.All.slice(0, 3).map(a => <SavedRecording key={a.id} activity={a} />)}
        {r.ready && !groups.All.length && (
          <Text style={ui.text}>Finish an activity to review its route and splits here before you submit.</Text>
        )}
        <Link href="/hub/history" style={[ui.link, { color: accent }]}>Online history & verification</Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center",
    borderColor: colors.border, borderWidth: 1,
  },
  flex: { flex: 1 },
  shortcuts: { flexDirection: "row", gap: 8 },
  shortcut: { flex: 1, paddingHorizontal: 5, paddingVertical: 14, gap: 8, alignItems: "center",
    backgroundColor: colors.light, borderRadius: 15, borderWidth: 1, borderColor: colors.border },
  queue: { backgroundColor: colors.glass, borderColor: colors.border, borderWidth: 1, borderRadius: 15, paddingVertical: 3 },
  action: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 15 },
  description: { flexGrow: 1, flexBasis: 100, gap: 3 },
  result: { alignItems: "flex-end", gap: 4, marginLeft: "auto" },
  status: { alignSelf: "flex-end", fontSize: 11 },
  verified: { color: colors.success, backgroundColor: "#45dd8c1a" },
  neutral: { color: colors.muted, backgroundColor: colors.light },
});
