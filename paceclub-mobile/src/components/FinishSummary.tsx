import { StyleSheet, Text, View } from "react-native";
import { duration, pace, type LocalActivity, type Point } from "../activity/model";
import type { TrailLoop } from "../activity/loops";
import { speedKmh } from "../activity/metrics";
import { activityTitle, localRecords } from "../activity/summary";
import { activityLabel, RouteTrace, ui } from "./ActivityUI";
import { Icon } from "./Icon";
import { colors, useTheme } from "./theme";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={ui.caption}>{label}</Text>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.value}>{value}</Text>
    </View>
  );
}

export function FinishSummary({ activity: a, activities }: {
  activity: LocalActivity; activities: LocalActivity[];
}) {
  const { accent, tint } = useTheme();
  const seconds = a.activeMs / 1000;
  const elapsed = ((a.endedAt ?? a.updatedAt) - a.startedAt) / 1000;
  const records = localRecords(a, activities);
  return (
    <>
      <View style={{ gap: 7 }}>
        <View style={ui.between}>
          <View style={ui.row}>
            <Icon name={a.type} color={accent} />
            <Text style={[ui.eyebrow, { color: accent }]}>{a.type.toUpperCase()} COMPLETE</Text>
          </View>
          <Text style={ui.badge}>{activityLabel(a)}</Text>
        </View>
        <Text accessibilityRole="header" style={ui.title}>{activityTitle(a)}</Text>
        <Text style={ui.caption}>{new Date(a.startedAt).toLocaleString()}</Text>
      </View>
      <View style={ui.card}>
        <View>
          <Text style={[ui.eyebrow, { color: accent }]}>DISTANCE</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.timer, styles.distance]}>
            {(a.distanceM / 1000).toFixed(2)}<Text style={[ui.heading, { color: accent }]}> km</Text>
          </Text>
        </View>
        <View style={styles.line}>
          <Stat label="Active time" value={duration(seconds)} />
          <Stat label="Elapsed time" value={duration(elapsed)} />
        </View>
        <View style={styles.line}>
          <Stat label="Avg pace · min/km" value={pace(a.distanceM, seconds)} />
          <Stat label="Avg speed · km/h" value={speedKmh(a.distanceM, seconds)} />
        </View>
        <Text style={ui.caption}>
          Phone estimates · {duration(elapsed - seconds)} paused
          {!!a.autoPauseCount && ` · ${a.autoPauseCount} automatic ${a.autoPauseCount === 1 ? "pause" : "pauses"}`}
        </Text>
        {!!records.length && (
          <View style={[styles.record, { backgroundColor: tint }]}>
            <Icon name="trophy" color={accent} size={25} />
            <View style={styles.stat}>
              <Text style={ui.label}>{records.join(" · ")}</Text>
              <Text style={ui.caption}>Personal best on this phone at the time of this {a.type}.</Text>
            </View>
          </View>
        )}
      </View>
    </>
  );
}

function time(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function FinishRoute({ points, loops }: { points: Point[]; loops?: TrailLoop[] }) {
  const { accent } = useTheme();
  if (!points.length) return <Text style={ui.note}>No GPS points were saved for this route.</Text>;
  return (
    <View style={{ gap: 10 }}>
      <View style={ui.between}>
        <Text style={ui.heading}>Your route</Text>
        <View style={ui.row}>
          <Icon name="lock" size={15} color={accent} />
          <Text style={ui.caption}>Private · {points.length} GPS points</Text>
        </View>
      </View>
      <RouteTrace points={points} summary loops={loops} />
      <View style={ui.between}>
        <View style={ui.row}>
          <View style={[styles.marker, { backgroundColor: "#187340" }]} />
          <Text style={ui.label}>Start · {time(points[0].timestamp)}</Text>
        </View>
        {points.length > 1 && (
          <View style={ui.row}>
            <View style={[styles.marker, { backgroundColor: "#c03827" }]} />
            <Text style={ui.label}>Finish · {time(points[points.length - 1].timestamp)}</Text>
          </View>
        )}
      </View>
      {points.some(p => p.segment !== points[0].segment) && (
        <Text style={ui.caption}>Route gaps indicate pauses or missing GPS samples.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  distance: { fontSize: 56, letterSpacing: -2, fontWeight: "700" },
  line: { flexDirection: "row", gap: 10, borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 10 },
  stat: { flex: 1, gap: 3 },
  value: { color: colors.ink, fontVariant: ["tabular-nums"], fontSize: 23, fontWeight: "600" },
  record: { borderRadius: 14, padding: 12, gap: 12, flexDirection: "row", alignItems: "center" },
  marker: { width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: colors.ink },
});
