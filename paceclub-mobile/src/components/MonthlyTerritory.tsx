import { useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { landSize } from "../activity/loops";
import { countdown, monthName, projection, timeToReset, type TerritoryMonth } from "../activity/territory-month";
import { ui } from "./ActivityUI";
import { Icon } from "./Icon";
import { colors, useTheme } from "./theme";

function ResetTimer({ month, refresh }: { month: TerritoryMonth; refresh: () => void }) {
  const [seconds, setSeconds] = useState(() => timeToReset(month, 0));
  useEffect(() => {
    const received = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const left = timeToReset(month, Date.now() - received);
      setSeconds(left);
      if (!left) {
        refresh();
        return;
      }
      // Only count individual seconds during the last day.
      timer = setTimeout(tick, left >= 86400 ? (left % 60 + 1) * 1000 : 1000);
    };
    tick();
    const foreground = AppState.addEventListener("change", state => {
      if (state === "active") refresh();
    });
    return () => {
      clearTimeout(timer);
      foreground.remove();
    };
  }, [month, refresh]);
  return (
    <View style={styles.clock}>
      <Text style={ui.caption}>Map resets in</Text>
      <Text style={[ui.label, styles.digits]}>{countdown(seconds)}</Text>
    </View>
  );
}

export function MonthlyTerritory({ month, area, refresh }: {
  month: TerritoryMonth; area: number; refresh: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { accent, tint } = useTheme();
  const { current, next, remaining, progress } = projection(month.tiers, area);
  return (
    <View style={[ui.card, styles.panel]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
        accessibilityHint="Show reward tiers and your monthly results"
        style={styles.toggle} onPress={() => setExpanded(open => !open)}>
        <View style={ui.between}>
          <View style={styles.reward}>
            <View style={[styles.gift, { backgroundColor: tint }]}>
              <Icon name="gift" color={accent} />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={ui.caption}>Estimated reward</Text>
              <Text style={[ui.label, { color: accent }]}>
                {current ? current.tokens + " tokens · " + current.xp + " XP" : "No reward yet"}
              </Text>
            </View>
          </View>
          <ResetTimer month={month} refresh={refresh} />
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: accent }]} />
        </View>
        <View style={styles.reward}>
          <Text style={[ui.caption, { flex: 1 }]}>
            {next ? landSize(remaining) + " more for " + next.tokens + " tokens · " + next.xp + " XP"
              : "Highest tier reached. Hold your land until reset."}
          </Text>
          <Text style={[ui.caption, { color: accent }]}>{expanded ? "Hide" : "Tiers"}</Text>
          <Icon name="down" color={accent} size={15} />
        </View>
      </Pressable>
      {expanded && <>
        <Text style={ui.heading}>{monthName(month.month_start)}</Text>
        <Text style={ui.text}>
          At midnight on the 1st in Manila, you earn the highest tier for the land you still own.
          Rewards arrive automatically. Everyone starts the new month with an empty map.
        </Text>
        <View style={{ gap: 3 }}>
          {month.tiers.map(tier => (
            <View key={tier.min_m2} style={[styles.tier, tier === current && { backgroundColor: tint }]}>
              <View style={styles.reward}>
                <Icon name={tier === current ? "check" : "flag"} size={16}
                  color={tier === current ? colors.success : colors.muted} />
                <Text style={ui.label}>{landSize(tier.min_m2)}</Text>
              </View>
              <Text style={ui.label}>{tier.tokens} tokens · {tier.xp} XP</Text>
            </View>
          ))}
        </View>
        <Text style={ui.caption}>
          Walk or run this month and get your claim accepted before reset. Lost land lowers your total.
          Overlapping loops count once.
        </Text>
        <Text style={ui.eyebrow}>YOUR MONTHLY RESULTS</Text>
        {!month.history.length && <Text style={ui.caption}>Your first result will appear after reset.</Text>}
        {month.history.map(row => (
          <View key={row.month_start} style={ui.between}>
            <View>
              <Text style={ui.label}>{monthName(row.month_start)}</Text>
              <Text style={ui.caption}>{landSize(row.area_m2)} held</Text>
            </View>
            <Text style={[ui.label, { color: colors.success }]}>{row.tokens} tokens · {row.xp} XP</Text>
          </View>
        ))}
        <Link href="/hub/rewards" style={ui.link}>View rewards and balance</Link>
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 14, gap: 12 },
  toggle: { gap: 10 },
  clock: { alignItems: "flex-end" },
  digits: { fontVariant: ["tabular-nums"] },
  gift: { width: 36, height: 36, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  reward: { flexDirection: "row", alignItems: "center", gap: 7, maxWidth: "100%" },
  track: { height: 5, backgroundColor: colors.border, borderRadius: 3 },
  fill: { height: 5, borderRadius: 3 },
  tier: { ...ui.between, paddingVertical: 10, paddingHorizontal: 7, borderRadius: 10 },
});
