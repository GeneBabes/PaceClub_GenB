import { useCallback, useState } from "react";
import { AppState, StyleSheet, Switch, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { activeMs, duration, STILL_MS, type LocalActivity, type Point } from "../activity/model";
import { currentRate, gpsStatus, rate, splitSeconds } from "../activity/metrics";
import { bestSplit, summarySplits } from "../activity/summary";
import { activityLabel, ui } from "./ActivityUI";
import { Icon } from "./Icon";
import { colors, useTheme } from "./theme";

export function AutoPauseOption({ value, disabled, onChange }: {
  value: boolean; disabled: boolean; onChange: (enabled: boolean) => void;
}) {
  const { primary, glow } = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        <Text style={ui.label}>Auto-pause</Text>
        <Text style={ui.caption}>
          After {STILL_MS / 1000} seconds still, pause the timer. GPS stays on to detect movement and resume.
        </Text>
      </View>
      <Switch accessibilityLabel="Auto-pause" value={value} disabled={disabled}
        thumbColor={value ? primary : colors.muted}
        trackColor={{ true: glow, false: colors.fieldBorder }} onValueChange={onChange} />
    </View>
  );
}

function Metric({ value, label, highlight }: { value: string; label: string; highlight?: boolean }) {
  const { accent } = useTheme();
  return (
    <View style={styles.grow}>
      <Text style={[styles.value, highlight && { color: accent }]} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </Text>
      <Text style={ui.caption}>{label}</Text>
    </View>
  );
}

export function RecordingStats({ activity: a, points }: { activity: LocalActivity; points: Point[] }) {
  const [now, setNow] = useState(() => Date.now());
  // Only these readouts tick. The map and the rest of the screen can stay idle.
  useFocusEffect(useCallback(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    function refresh(state: string) {
      clearInterval(timer);
      if (state === "active") {
        setNow(Date.now());
        timer = setInterval(() => setNow(Date.now()), 1000);
      }
    }
    refresh(AppState.currentState ?? "active");
    const subscription = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []));
  const time = Math.max(a.updatedAt, now);
  const seconds = activeMs(a, time) / 1000;
  const { bars, label } = gpsStatus(a, time);
  const gpsColor = bars >= 2 ? colors.success : colors.warning;
  const paused = a.autoPaused || a.phase === "paused";
  const unit = a.type === "ride" ? "km/h" : "min/km";
  return (
    <View style={styles.stats}>
      <View style={ui.between}>
        <View style={styles.row}>
          <Icon name={a.type} size={19} color={paused ? colors.warning : colors.success} />
          <Text accessibilityLiveRegion="polite" style={[ui.label, { color: paused ? colors.warning : colors.success }]}>
            {a.type[0].toUpperCase() + a.type.slice(1)} · {activityLabel(a)}
          </Text>
        </View>
        <View style={styles.row}>
          <View style={styles.bars}>
            {[1, 2, 3].map(i => <View key={i} style={{
              height: 3 + 4 * i, width: 4, borderRadius: 2, backgroundColor: i <= bars ? gpsColor : colors.fieldBorder,
            }} />)}
          </View>
          <Text style={ui.caption}>{label}</Text>
        </View>
      </View>
      <View>
        <View style={ui.between}>
          <Text style={[ui.eyebrow, { color: colors.muted }]}>ACTIVE TIME</Text>
          <Text style={ui.caption}>Elapsed {duration((time - a.startedAt) / 1000)}</Text>
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.timer, styles.timer]}>{duration(seconds)}</Text>
      </View>
      <View style={[styles.row, styles.divider]}>
        <Metric value={(a.distanceM / 1000).toFixed(2)} label="Distance · km" highlight />
        <Metric value={currentRate(a, points, time)} label={`Now · ${unit}`} />
        <Metric value={rate(a.type, a.distanceM, seconds)} label={`Avg · ${unit}`} />
      </View>
    </View>
  );
}

function splitTime(seconds: number) {
  const formatted = duration(Math.round(seconds));
  return formatted.startsWith("00:") ? formatted.slice(3) : formatted;
}

export function SplitProgress({ activity: a }: { activity: LocalActivity }) {
  const { primary } = useTheme();
  const times = a.splitTimesMs;
  const km = Math.floor(a.distanceM / 1000);
  const metres = Math.floor(a.distanceM % 1000);
  return (
    <View style={{ gap: 8 }}>
      <View style={ui.between}>
        <Text style={ui.label}>Km {km + 1} · {1000 - metres} m to go</Text>
        {!!times?.length && (
          <Text style={ui.caption}>Last km · {splitTime(splitSeconds(times, times.length - 1))}</Text>
        )}
      </View>
      <View style={styles.track}>
        <View style={{ height: "100%", width: `${metres / 10}%`, backgroundColor: primary }} />
      </View>
    </View>
  );
}

export function KilometreSplits({ activity: a }: { activity: LocalActivity }) {
  const { accent } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const splits = summarySplits(a);
  if (!splits.length) return null;
  const best = bestSplit(a);
  const ride = a.type === "ride";
  return (
    <View style={ui.card}>
      <Text style={ui.heading}>Kilometre splits</Text>
      {best && (
        <View style={ui.row}>
          <Icon name="flag" size={17} color={accent} />
          <Text style={[ui.label, { color: accent }]}>Fastest full km · Km {best.km} in {splitTime(best.seconds)}</Text>
        </View>
      )}
      <View style={styles.row}>
        {["Km", "Split", ride ? "km/h" : "min/km", "Active"].map(title => (
          <Text key={title} style={[ui.caption, styles.grow]}>{title}</Text>
        ))}
      </View>
      {(expanded ? splits : splits.slice(0, 5)).map(({ metres, seconds, active }, i) => {
        const partial = metres < 1000;
        const color = i + 1 === best?.km ? accent : colors.ink;
        return (
          <View style={[styles.row, styles.divider]} key={i}>
            {[partial ? Math.floor(metres) + " m" : String(i + 1), splitTime(seconds),
              rate(a.type, metres, seconds), splitTime(active)].map((value, column) => (
              <Text key={column} style={[ui.label, styles.grow, { color }]} numberOfLines={1} adjustsFontSizeToFit>
                {value}
              </Text>
            ))}
          </View>
        );
      })}
      {splits.length > 5 && (
        <Text style={[ui.link, { color: accent }]} accessibilityRole="button"
          accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}>
          {expanded ? "Show fewer" : `Show all ${splits.length} splits`}
        </Text>
      )}
      <Text style={ui.caption}>Times exclude pauses. The last partial kilometre is shown in metres.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: {
    backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 16, paddingVertical: 14, borderRadius: 22, gap: 13,
  },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 2 },
  grow: { flex: 1, gap: 3 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 },
  timer: { fontSize: 58, letterSpacing: -2, fontWeight: "700" },
  value: { color: colors.ink, fontSize: 28, letterSpacing: -0.8, fontWeight: "700", fontVariant: ["tabular-nums"] },
  track: { height: 6, backgroundColor: colors.border, borderRadius: 4, overflow: "hidden" },
});
