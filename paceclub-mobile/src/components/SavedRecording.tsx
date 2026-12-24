import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { activityTitle } from "../activity/summary";
import { duration, type LocalActivity } from "../activity/model";
import { Icon } from "./Icon";
import { activityLabel, ui } from "./ActivityUI";
import { colors, useTheme } from "./theme";

export function SavedRecording({ activity: a }: { activity: LocalActivity }) {
  const { accent, tint } = useTheme();
  const date = new Date(a.startedAt);
  const claim = a.territory?.status;
  const pending = a.sync === "queued" || claim === "queued";
  const state = a.sync === "queued" ? "Upload queued" : claim === "queued" ? "Claim queued"
    : claim === "blocked" ? "Review claim" : claim ? "Claim " + claim
    : a.sync === "draft" ? "Draft" : activityLabel(a);
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Review activity and upload status"
      onPress={() => router.push({ pathname: "/activity/[id]", params: { id: a.id } })}
      style={({ pressed }) => [styles.row, pressed && ui.pressed]}>
      <View style={[styles.symbol, { backgroundColor: tint }]}>
        <Icon name={a.type} size={23} color={accent} />
      </View>
      <View style={styles.details}>
        <Text style={ui.label} numberOfLines={1}>{activityTitle(a)}</Text>
        <Text style={ui.caption}>
          {date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
          {" · "}{date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
        </Text>
        <Text style={[ui.caption, { color: pending || (claim && claim !== "accepted") ? colors.warning
          : a.sync === "synced" ? colors.success : accent }]}>{state}</Text>
      </View>
      <View style={styles.result}>
        <Text style={ui.label}>{(a.distanceM / 1000).toFixed(2)} km</Text>
        <Text style={ui.caption}>{duration(a.activeMs / 1000)}</Text>
      </View>
      <Icon name="chevron" color={colors.muted} size={15} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 13,
    borderTopWidth: 1, borderTopColor: colors.border },
  symbol: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 13 },
  details: { flex: 1, gap: 3 },
  result: { maxWidth: "38%", gap: 4, alignItems: "flex-end" },
});
