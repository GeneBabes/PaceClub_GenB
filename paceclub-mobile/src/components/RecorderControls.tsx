import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useRecorder } from "../providers/RecorderProvider";
import { colors, useTheme } from "./theme";
import { Icon, type IconName } from "./Icon";
import { ui } from "./ActivityUI";

function Action({ title, icon, onPress, disabled, main }: {
  title: string; icon: IconName; onPress: () => void; disabled: boolean; main?: boolean;
}) {
  const { primary } = useTheme();
  const color = main ? colors.dark : colors.ink;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }}
      onPress={onPress} style={({ pressed }) => [
        styles.button, styles.grow, main && { backgroundColor: primary },
        disabled && ui.disabled, pressed && ui.pressed,
      ]}>
      <Icon name={icon} color={color} />
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.title, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function RecorderControls({ locked, setLocked }: {
  locked: boolean; setLocked: (locked: boolean) => void;
}) {
  const r = useRecorder();
  const { accent, tint } = useTheme();
  const a = r.activity;
  if (!a) return null;
  const disabled = r.busy || !r.ready || r.fatal;
  const paused = a.phase === "paused";
  const finish = () => Alert.alert(
    `Finish this ${a.type}?`,
    "Your route will be saved on this phone for review.",
    [
      { text: "Cancel", style: "cancel" },
      { text: "Finish", onPress: () => void r.finish().then(id => {
        if (!id) return;
        // Back returns to the screen that opened the recorder. On a cold
        // restore, keep the only screen underneath the summary reachable.
        const review = { pathname: "/activity/[id]" as const, params: { id } };
        if (router.canGoBack()) router.replace(review);
        else router.push(review);
      }) },
    ],
  );
  return (
    <View style={styles.footer}>
      <View style={styles.actions}>
        {locked ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Hold for one second to unlock controls"
            delayLongPress={1000} onLongPress={() => setLocked(false)}
            accessibilityActions={[{ name: "activate", label: "Unlock controls" }]}
            onAccessibilityAction={() => setLocked(false)}
            style={({ pressed }) => [styles.button, styles.grow, { backgroundColor: tint }, pressed && { borderColor: accent }]}>
            <Icon name="lock" color={accent} />
            <Text style={styles.title}>Hold 1 sec to unlock</Text>
          </Pressable>
        ) : (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="Lock recording controls"
              onPress={() => setLocked(true)} style={({ pressed }) => [styles.button, styles.lock, pressed && ui.pressed]}>
              <Icon name="lock" size={22} />
            </Pressable>
            <Action main disabled={disabled} icon={paused ? "play" : "pause"}
              title={paused ? "Resume" : a.autoPaused ? "Pause GPS" : "Pause"}
              onPress={() => paused ? void r.resume() : void r.pause()} />
            <Action disabled={disabled} icon="flag" title="Finish" onPress={finish} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.canvas,
    paddingHorizontal: 16, paddingVertical: 12,
  },
  actions: {
    width: "100%", maxWidth: 684, flexDirection: "row", gap: 9, alignSelf: "center",
  },
  button: {
    alignItems: "center", justifyContent: "center", flexDirection: "row",
    minHeight: 60, backgroundColor: colors.light, borderColor: colors.border, borderWidth: 1,
    borderRadius: 18, gap: 7, paddingHorizontal: 8, paddingVertical: 10,
  },
  grow: { flex: 1 },
  title: { color: colors.ink, fontSize: 17, fontWeight: "700", flexShrink: 1 },
  lock: { width: 52 },
});
