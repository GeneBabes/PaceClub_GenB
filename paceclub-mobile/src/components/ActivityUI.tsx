import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, router } from "expo-router";
import { useRecorder } from "../providers/RecorderProvider";
import { Icon } from "./Icon";
import { useState, type ReactNode } from "react";
import { MapScroll } from "./MapScroll";
import type { LocalActivity } from "../activity/model";

import { Backdrop, colors, display, rose, useTheme } from "./theme";

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: {
    paddingHorizontal: 18, paddingTop: 16, paddingBottom: 40, gap: 18,
    width: "100%", maxWidth: 720, alignSelf: "center",
  },
  eyebrow: {
    color: rose.accent, fontSize: 10, letterSpacing: 1.7, fontWeight: "700",
  },
  title: {
    color: colors.ink, fontFamily: display, fontSize: 36, letterSpacing: -1.35,
  },
  heading: { color: colors.ink, fontSize: 20, letterSpacing: -0.6, fontWeight: "700" },
  label: { color: colors.ink, fontSize: 14, fontWeight: "600" },
  text: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  caption: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  card: {
    backgroundColor: colors.glass, borderRadius: 19, borderWidth: 1,
    borderColor: colors.border, padding: 18, gap: 14,
  },
  row: {
    flexDirection: "row", gap: 10, flexWrap: "wrap", alignItems: "center",
  },
  between: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    flexWrap: "wrap", gap: 8,
  },
  button: {
    backgroundColor: rose.primary, paddingVertical: 12, paddingHorizontal: 15,
    minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: "transparent",
    alignItems: "center", justifyContent: "center", maxWidth: "100%",
  },
  buttonText: { color: colors.dark, textAlign: "center", fontSize: 14, fontWeight: "700" },
  secondary: { backgroundColor: colors.light, borderColor: colors.border },
  secondaryText: { color: colors.ink },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.72 },
  link: {
    color: rose.accent, fontWeight: "700", paddingVertical: 12, minHeight: 44,
  },
  note: {
    backgroundColor: rose.tint, color: colors.ink, borderRadius: 13,
    padding: 13, lineHeight: 21, borderWidth: 1, borderColor: colors.border,
    overflow: "hidden",
  },
  error: { backgroundColor: colors.dangerBg, color: colors.danger },
  badge: {
    color: colors.warning, backgroundColor: "#ffbc4219", alignSelf: "flex-start",
    paddingVertical: 5, paddingHorizontal: 10, borderRadius: 20, fontSize: 12,
    fontWeight: "600", overflow: "hidden",
  },
  number: { color: colors.ink, fontFamily: display, fontSize: 30, fontVariant: ["tabular-nums"] },
  timer: {
    color: colors.ink, fontSize: 43, fontWeight: "600", fontVariant: ["tabular-nums"],
    letterSpacing: -1,
  },
  liveBar: {
    flexDirection: "row", alignItems: "center", gap: 9, minHeight: 46, paddingHorizontal: 14,
    paddingVertical: 9, borderWidth: 1, borderColor: colors.border, borderRadius: 14,
    marginHorizontal: 16, marginVertical: 5, maxWidth: 684,
  },
});

function RecordingBanner() {
  const { activity: a } = useRecorder();
  const { accent, tint } = useTheme();
  if (!a) return null;
  const label = activityLabel(a);
  return (
    <View style={{ width: "100%", maxWidth: 720, alignSelf: "center" }}>
      <Pressable accessibilityRole="button" accessibilityHint="Return to recorder"
        onPress={() => router.navigate("/record")}
        style={({ pressed }) => [ui.liveBar, { backgroundColor: tint }, pressed && ui.pressed]}>
        <Icon name={a.type} color={accent} />
        <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.label, { flex: 1 }]}>
          {label} · {a.type}
        </Text>
        <Text style={ui.label}>{(a.distanceM / 1000).toFixed(2)} km</Text>
        <Icon name="chevron" size={16} color={accent} />
      </Pressable>
    </View>
  );
}

export function Screen({ children, full = false, header, footer, recorder = false, scroll = true }: {
  children: ReactNode;
  full?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  recorder?: boolean;
  scroll?: boolean;
}) {
  const [mapActive, setMapActive] = useState(false);
  return (
    <SafeAreaView edges={full ? ["top", "bottom", "left", "right"] : ["bottom", "left", "right"]} style={ui.screen}>
      <Backdrop />
      {header}
      {!recorder && <RecordingBanner />}
      {scroll ? <ScrollView
        scrollEnabled={!mapActive}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={ui.content}
      >
        <MapScroll.Provider value={setMapActive}>{children}</MapScroll.Provider>
      </ScrollView> : children}
      {footer}
    </SafeAreaView>
  );
}

export function Button({
  children, onPress, disabled = false, secondary = false, danger = false, style,
}: {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  danger?: boolean;
  style?: ViewStyle;
}) {
  const { primary } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        ui.button,
        secondary ? ui.secondary : { backgroundColor: primary },
        danger && { backgroundColor: colors.dangerBg, borderColor: colors.border },
        disabled && ui.disabled,
        pressed && ui.pressed,
        style,
      ]}
    >
      <Text style={[ui.buttonText, secondary && ui.secondaryText, danger && { color: colors.danger }]}>
        {children}
      </Text>
    </Pressable>
  );
}

export function AccountRequired() {
  return (
    <Screen full>
      <Text style={ui.heading}>Sign in to record your activity.</Text>
      <Text style={ui.text}>
        Use the same account on your phone and on the PaceClub website.
      </Text>
      <Link href="/" style={ui.link}>
        Go to your account
      </Link>
    </Screen>
  );
}
export { ActivityMap as RouteTrace } from "./ActivityMap";
export function activityLabel(a: LocalActivity) {
  return a.phase === "recording"
    ? a.autoPaused ? "Auto-paused" : "Recording"
    : a.phase === "paused"
      ? "Paused"
      : a.sync === "synced"
        ? "Submitted"
        : a.sync === "queued"
          ? "Waiting to upload"
          : "Ready to review";
}
