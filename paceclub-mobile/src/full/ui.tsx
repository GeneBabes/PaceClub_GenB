import { useEffect, useState, type ReactNode } from "react";
import {
  Alert,
  Image,
  Text,
  TextInput,
  View,
  StyleSheet,
  Pressable,
  type KeyboardTypeOptions,
} from "react-native";
import { TopBar } from "../components/Navigation";
import { Skeleton, type SkeletonKind } from "../components/Skeleton";
import { router, useLocalSearchParams } from "expo-router";
import { Button, Screen, ui } from "../components/ActivityUI";
import { colors, useTheme } from "../components/theme";
import { checked, db } from "./data";
export { Button, ui };
export const styles = StyleSheet.create({
  input: {
    borderWidth: 1, borderColor: colors.fieldBorder, borderRadius: 11,
    padding: 13, backgroundColor: colors.field, color: colors.ink, minHeight: 48,
    fontSize: 16,
  },
  choice: {
    paddingHorizontal: 13, paddingVertical: 10, minHeight: 44, maxWidth: "100%",
    borderRadius: 12, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.light, justifyContent: "center",
  },
  divider: {
    borderTopWidth: 1, borderColor: colors.border, paddingTop: 12, gap: 10,
  },
  pageTitle: { gap: 9, marginBottom: 3 },
});
export function P({
  children,
  note = false,
}: {
  children: ReactNode;
  note?: boolean;
}) {
  const { tint } = useTheme();
  return <Text style={note ? [ui.note, { backgroundColor: tint }] : ui.text}>{children}</Text>;
}
export function H({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={ui.heading}>{children}</Text>;
}
export function Card({ children, highlighted = false }: { children: ReactNode; highlighted?: boolean }) {
  const { primary } = useTheme();
  return <View style={[ui.card, highlighted && { borderColor: primary }]}>{children}</View>;
}
export function Field({
  label,
  value,
  onChange,
  multiline = false,
  keyboardType,
  maxLength = 2000,
}: {
  label: string;
  value: string;
  onChange: (x: string) => void;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
}) {
  const [focused, setFocused] = useState(false);
  const { primary } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        keyboardAppearance="dark"
        selectionColor={primary}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === "url" ? "none" : "sentences"}
        autoCorrect={keyboardType === "url" ? false : undefined}
        maxLength={maxLength}
        style={[
          styles.input,
          focused && { borderColor: primary },
          multiline && { minHeight: 90, textAlignVertical: "top" },
        ]}
      />
    </View>
  );
}
export function Choices({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onChange: (x: string) => void;
}) {
  const { primary, tint } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text style={ui.label}>{label}</Text>
      <View style={ui.row}>
        {options.map((o) => (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: o.id === value }}
            onPress={() => onChange(o.id)}
            style={({ pressed }) => [
              styles.choice,
              o.id === value && { backgroundColor: tint, borderColor: primary },
              pressed && ui.pressed,
            ]}
          >
            <Text
              style={{
                color: o.id === value ? primary : colors.ink,
                fontWeight: "600",
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
export function Feedback({
  state, skeleton,
}: {
  state: { error?: string; message?: string; loading?: boolean; data?: unknown };
  skeleton?: SkeletonKind;
}) {
  const { tint } = useTheme();
  const text = state.error || state.message;
  if (!text && state.loading && state.data === undefined) return <Skeleton kind={skeleton} />;
  return text ? (
    <Text
      accessibilityLiveRegion="polite"
      style={[ui.note, state.error ? ui.error : { backgroundColor: tint }]}
    >
      {text}
    </Text>
  ) : null;
}
export function LinkButton({
  section,
  label,
}: {
  section: string;
  label: string;
}) {
  return (
    <Button
      secondary
      onPress={() =>
        router.push({ pathname: "/hub/[section]", params: { section } })
      }
    >
      {label}
    </Button>
  );
}
const eyebrows: Record<string, string> = {
  home: "ON THIS PHONE",
  history: "YOUR MOVEMENT, ALL TOGETHER",
  analytics: "KNOW YOUR PROGRESS",
  community: "SMALL WINS, SHARED",
  clubs: "BETTER TOGETHER",
  chat: "A COMMUNITY IN CONVERSATION",
  play: "FIND YOUR NEXT STEP",
  territory: "OPEN MAP",
  rewards: "A LITTLE MORE YOU",
  notifications: "STAY IN THE LOOP",
  profile: "ACCOUNT",
  safety: "CHECK-INS",
  moderation: "MODERATION",
};

export function Frame({ title, subtitle, children }: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const { accent } = useTheme();
  return (
    <Screen full header={<TopBar section={section} />}>
      <View style={styles.pageTitle}>
        <Text style={[ui.eyebrow, { color: accent }]}>
          {section ? eyebrows[section] || "PACECLUB" : "YOUR FIRST STEPS"}
        </Text>
        <Text accessibilityRole="header" style={ui.title}>{title}</Text>
        {subtitle && <P>{subtitle}</P>}
      </View>
      {children}
    </Screen>
  );
}

export function Confirm(label: string, body: string, work: () => void) {
  Alert.alert(label, body, [
    { text: "Cancel", style: "cancel" },
    { text: "Confirm", onPress: work },
  ]);
}
const avatarColors = ["#63364e", "#434279", "#27585b", "#74412c", "#394a73", "#52356c"];
export function Photo({
  path,
  bucket = "activity-photos",
  avatar = false,
  gold = false,
  name,
  size = 80,
  cover = false,
  colorful = false,
}: {
  path: string | null;
  bucket?: string;
  avatar?: boolean;
  gold?: boolean;
  name?: string;
  size?: number;
  cover?: boolean;
  colorful?: boolean;
}) {
  const [signed, setSigned] = useState<{ key: string; url: string } | null>(
    null,
  );
  const [failed, setFailed] = useState("");
  const [loaded, setLoaded] = useState("");
  useEffect(() => {
    if (!path) return;
    let live = true;
    const refresh = async () => {
      try {
        const data = checked(
          await db.storage.from(bucket).createSignedUrl(path, 300),
        );
        if (live && data) {
          setFailed("");
          setSigned({ key: bucket + path, url: data.signedUrl });
        }
      } catch {
        if (live) { setSigned(null); setFailed(bucket + path); }
      }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 240000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [path, bucket]);
  const avatarStyle = {
    width: size, height: size, borderRadius: size / 2,
    borderWidth: gold ? 3 : 1, borderColor: gold ? "#d3a547" : colors.border,
    backgroundColor: colors.surface,
  };
  const key = bucket + path;
  const url = path && signed?.key === key ? signed.url : null;
  const unavailable = failed === key || (!!url && failed === url);
  if (!avatar && path) return (
    <View style={cover ? StyleSheet.absoluteFill : { height: 210, borderRadius: 12, overflow: "hidden" }}>
      {url && !unavailable && <Image source={{ uri: url }} style={StyleSheet.absoluteFill}
        accessibilityLabel="Shared activity photo" onLoad={() => setLoaded(key)} onError={() => setFailed(url)} />}
      {unavailable ? <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface, justifyContent: "center", alignItems: "center" }]}>
        <Text style={ui.caption}>Photo unavailable</Text>
      </View> : loaded !== key && <Skeleton kind="media" label="Loading activity photo" />}
    </View>
  );
  if (!url || unavailable) {
    if (!avatar || !name) return null;
    const initials = name.trim().split(/\s+/).slice(0, colorful ? 2 : 1)
      .map(word => Array.from(word)[0]).join("").toUpperCase();
    const index = Array.from(name).reduce((n, letter) => n + letter.charCodeAt(0), 0) % avatarColors.length;
    return (
      <View style={[avatarStyle, { alignItems: "center", justifyContent: "center" },
        colorful && { backgroundColor: avatarColors[index] }]}>
        <Text style={[ui.heading, { fontSize: size * (initials.length > 1 ? 0.33 : 0.4) }]}>
          {initials || "P"}
        </Text>
      </View>
    );
  }
  return (
    <Image
      accessibilityLabel="Profile picture"
      source={{ uri: url }}
      onError={() => setFailed(url)}
      style={avatarStyle}
    />
  );
}
