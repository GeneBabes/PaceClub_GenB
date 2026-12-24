import { useState } from "react";
import { Link, router, useLocalSearchParams } from "expo-router";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { activityFilter, activityFilters, deviceRecordings } from "../activity/device";
import { AccountRequired, Button, ui } from "../components/ActivityUI";
import { ActivityScreen } from "../components/Navigation";
import { Skeleton } from "../components/Skeleton";
import { SavedRecording } from "../components/SavedRecording";
import { RecorderMessage } from "../components/StartPanel";
import { colors, useTheme } from "../components/theme";
import { useAuth } from "../providers/AuthProvider";
import { useRecorder } from "../providers/RecorderProvider";

const empty = {
  All: "Finished recordings on this phone will appear here.",
  Drafts: "No drafts to review.",
  Queued: "No uploads or claims waiting.",
  Submitted: "Activities you submit from this phone will appear here.",
};

export default function ActivitiesScreen() {
  const { accent, tint } = useTheme();
  const { session, ready } = useAuth();
  const r = useRecorder();
  const params = useLocalSearchParams<{ filter?: string }>();
  const [filter, setFilter] = useState(() => activityFilter(params.filter));
  if (!ready || (session && !r.ready && !r.fatal)) return (
    <ActivityScreen section="activities"><Skeleton kind="activities" label="Loading saved recordings" /></ActivityScreen>
  );
  if (!session) return <AccountRequired />;
  const groups = deviceRecordings(r.activities);
  return (
    <ActivityScreen section="activities" scroll={false}>
      <FlatList data={groups[filter]} contentContainerStyle={ui.content}
        keyExtractor={a => a.id} renderItem={({ item }) => <SavedRecording activity={item} />}
        ListHeaderComponent={<View style={{ gap: 14 }}>
          <Text style={[ui.eyebrow, { color: accent }]}>ON THIS PHONE</Text>
          <View style={ui.between}>
            <Text style={ui.title}>Recordings</Text>
            <Button secondary onPress={() => router.navigate("/record")}>{r.activity ? "Recorder" : "Record"}</Button>
          </View>
          <RecorderMessage />
          <View style={{ flexDirection: "row", gap: 6 }}>
            {activityFilters.map(key => (
              <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: filter === key }}
                accessibilityLabel={key + ", " + groups[key].length}
                onPress={() => setFilter(key)}
                style={[styles.tab, filter === key && { backgroundColor: tint, borderColor: accent }]}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.count, filter === key && { color: accent }]}>
                  {groups[key].length}
                </Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.caption, filter === key && { color: accent }]}>{key}</Text>
              </Pressable>
            ))}
          </View>
          {!!groups.Queued.length && (filter === "All" || filter === "Queued") && (
            <View style={ui.card}>
              <Text style={ui.label}>Waiting to sync · {groups.Queued.length}</Text>
              <Text style={ui.text}>Uploads and territory claims retry when PaceClub is open and online.</Text>
              <Button disabled={r.syncing} onPress={() => void r.retry()}>
                {r.syncing ? "Syncing…" : "Retry now"}
              </Button>
            </View>
          )}
        </View>}
        ListEmptyComponent={r.ready ? <Text style={ui.text}>{empty[filter]}</Text> : undefined}
        ListFooterComponent={<Link href="/hub/history" style={ui.link}>Online history & verification</Link>} />
    </ActivityScreen>
  );
}

const styles = StyleSheet.create({
  count: { ...ui.label, fontSize: 17, fontVariant: ["tabular-nums"] },
  tab: { flex: 1, minHeight: 60, paddingHorizontal: 3, paddingVertical: 7, borderRadius: 14,
    alignItems: "center", justifyContent: "center", gap: 2,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.light },
});
