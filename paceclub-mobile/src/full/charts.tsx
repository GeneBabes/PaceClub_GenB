import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { Icon } from "../components/Icon";
import { colors, useTheme } from "../components/theme";
import { Card, H, P, ui } from "./ui";
import { weeklySeries } from "./chart-data";
import type { Dashboard } from "./types";

type Point = { label: string; value: number };

export function Trend({ points, unit, digits = 2, summary }: {
  points: Point[]; unit: string; digits?: number; summary?: string;
}) {
  const { accent, primary } = useTheme();
  const [selected, setSelected] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const values = points.filter(p => Number.isFinite(p.value));
  if (!values.length) return <P>Your verified activities will appear here.</P>;

  const peak = Math.max(1, Math.ceil(Math.max(...values.map(p => p.value))));
  const x = (i: number) => (i + 0.5) * 300 / values.length;
  const y = (value: number) => 145 - 135 * value / peak;
  const trace = values.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.value)}`).join(" ");
  const describe = (p: Point) => p.label + " · " + p.value.toFixed(digits) + " " +
    (unit === "sessions" && p.value === 1 ? "session" : unit);
  const current = selected === null ? undefined : values[selected];
  const last = values.length - 1;
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityLiveRegion="polite" style={[ui.label, { color: accent }]}>
        {current ? describe(current) : summary ?? describe(values[last])}
      </Text>
      <View style={styles.plot}>
        <View style={styles.axis}>
          {[peak, peak / 2, 0].map(value => <Text key={value} style={ui.caption}>{value}</Text>)}
        </View>
        <View style={{ flex: 1 }}>
          <Svg width="100%" height={155} viewBox="0 0 300 155" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="area" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0" stopColor={primary} stopOpacity={0.38} />
                <Stop offset="1" stopColor={primary} stopOpacity={0.01} />
              </LinearGradient>
            </Defs>
            {[0, 0.25, 0.5, 0.75, 1].map(f => (
              <Path key={f} d={`M0 ${y(peak * f)}H300`} stroke={colors.border} strokeDasharray="4 4" />
            ))}
            {last > 0 && (
              <>
                <Path d={`${trace} L${x(last)} 145 H${x(0)} Z`} fill="url(#area)" />
                <Path d={trace} fill="none" stroke={primary} strokeWidth={2.5} strokeLinejoin="round" />
              </>
            )}
            {values.map((p, i) => (
              <Circle key={i} cx={x(i)} cy={y(p.value)} r={selected === i ? 6 : 4.5}
                fill={selected === i ? colors.ink : primary} stroke={colors.surface} strokeWidth={1.5} />
            ))}
          </Svg>
          <View style={styles.targets}>
            {values.map((p, i) => (
              <Pressable key={i} accessibilityRole="button" accessibilityLabel={describe(p)}
                accessibilityState={{ selected: selected === i }}
                onPress={() => setSelected(selected === i ? null : i)} style={{ flex: 1 }} />
            ))}
          </View>
          <View style={ui.between}>
            <Text style={ui.caption}>{values[0].label}</Text>
            {last > 0 && <Text style={ui.caption}>{values[last].label}</Text>}
          </View>
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}>
        <Text style={[ui.link, { color: accent }]}>{expanded ? "Hide chart data" : "View chart data"}</Text>
      </Pressable>
      {expanded && values.map((p, i) => <Text key={i} style={ui.text}>{describe(p)}</Text>)}
    </View>
  );
}

const metrics = [
  { key: "distance", title: "Distance", unit: "km", digits: 2 },
  { key: "minutes", title: "Time", unit: "min", digits: 1 },
  { key: "sessions", title: "Sessions", unit: "sessions", digits: 0 },
] as const;

export function WeeklyActivity({ data }: { data: Dashboard }) {
  const { primary } = useTheme();
  const [metric, setMetric] = useState<typeof metrics[number]>(metrics[0]);
  const weeks = weeklySeries(data.weeks);
  const points = weeks.map(w => ({ label: w.label, value: w[metric.key] }));
  const total = points.reduce((sum, p) => sum + p.value, 0);
  const active = weeks.filter(w => w.sessions > 0).length;
  const unit = metric.key === "sessions" && total === 1 ? "session" : metric.unit;
  const segment = 2 * Math.PI * 52 / weeks.length;
  return (
    <>
      <Card>
        <H>Weekly activity</H>
        <View style={styles.metrics}>
          {metrics.map(m => (
            <Pressable key={m.key} accessibilityRole="button"
              accessibilityState={{ selected: m === metric }} onPress={() => setMetric(m)}
              style={[ui.button, styles.metric, m === metric ? { backgroundColor: primary } : ui.secondary]}>
              <Text style={[ui.buttonText, m !== metric && ui.secondaryText]}>{m.title}</Text>
            </Pressable>
          ))}
        </View>
        <Trend key={metric.key} unit={metric.unit} points={points} digits={metric.digits}
          summary={total.toFixed(metric.digits) + " " + unit + " · Last 12 weeks"} />
        <Text style={ui.caption}>{active ? "Tap a point to see the weekly total." : "No verified sessions in these 12 weeks."}</Text>
      </Card>
      <Card>
        <H>Consistency</H>
        <View style={styles.ring} accessible accessibilityLabel={active + " of 12 active weeks"}>
          <Svg width={158} height={158} viewBox="0 0 120 120">
            {weeks.map((w, i) => (
              <Circle key={w.date} cx={60} cy={60} r={52} fill="none" strokeWidth={9}
                stroke={w.sessions ? primary : colors.border} rotation={30 * i - 88.5} origin="60, 60"
                strokeDasharray={[segment * 0.9, segment * 11.1]} />
            ))}
          </Svg>
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <Text style={ui.number} numberOfLines={1} adjustsFontSizeToFit>{active} / 12</Text>
            <Text style={ui.caption}>active weeks</Text>
          </View>
        </View>
        <Text style={ui.caption}>Each segment marks one week. Highlighted weeks have verified activity.</Text>
      </Card>
    </>
  );
}

export function ProgressPanel({ balances }: { balances: Dashboard["balances"] }) {
  const { primary, accent } = useTheme();
  const xp = Math.max(0, Number(balances.xp));
  const level = 1 + Math.floor(xp / 500);
  const arc = Math.PI * 98;
  return (
    <Card>
      <View style={ui.between}>
        <H>Your progress</H>
        <Icon name="trophy" color={primary} size={22} />
      </View>
      <View style={styles.gauge} accessible accessibilityRole="progressbar"
        accessibilityLabel={`Level ${level}, progress toward level ${level + 1}`}
        accessibilityValue={{ min: 0, max: 500, now: xp % 500 }}>
        <Svg width="100%" height={120} viewBox="0 0 220 120">
          <Path d="M12 110 A98 98 0 0 1 208 110" stroke={colors.border} strokeWidth={12} fill="none" />
          <Path d="M12 110 A98 98 0 0 1 208 110" stroke={primary} strokeWidth={12}
            fill="none" strokeDasharray={[arc * (xp % 500) / 500, arc + 1]} />
          <Path d="M26 110 A84 84 0 0 1 194 110" stroke={colors.muted} strokeWidth={4}
            strokeDasharray="1 7" fill="none" />
        </Svg>
        <Text style={[ui.number, styles.level]} numberOfLines={1} adjustsFontSizeToFit>Level {level}</Text>
      </View>
      <Text style={[ui.text, { textAlign: "center" }]}>{xp % 500} / 500 XP to the next level</Text>
      <View style={[ui.between, styles.footer]}>
        <Text style={ui.label}>{xp.toLocaleString()} XP total</Text>
        <View style={ui.row}>
          <Icon name="gift" color={accent} size={18} />
          <Text style={ui.label}>{Number(balances.coins).toLocaleString()} tokens</Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  plot: { flexDirection: "row", gap: 10, marginTop: 8 },
  axis: { height: 155, justifyContent: "space-between", alignItems: "flex-end" },
  targets: { ...StyleSheet.absoluteFill, height: 155, flexDirection: "row" },
  metrics: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  metric: { paddingHorizontal: 9, flexGrow: 1, minHeight: 44 },
  center: { alignItems: "center", justifyContent: "center" },
  ring: { alignSelf: "center", width: 158, height: 158 },
  gauge: { alignSelf: "center", width: 220, maxWidth: "100%", alignItems: "center" },
  level: { position: "absolute", bottom: 4, maxWidth: "62%" },
  footer: { paddingTop: 15, borderTopWidth: 1, borderColor: colors.border },
});
