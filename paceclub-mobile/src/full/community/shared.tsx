import { useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Skeleton, type SkeletonKind } from "../../components/Skeleton";
import { ui } from "../../components/ActivityUI";
import { colors, useTheme } from "../../components/theme";
import { Icon, type IconName } from "../../components/Icon";
import { Button, Feedback, Field, Photo } from "../ui";
import { rpc, useAction, useData } from "../data";
import type { Room } from "./logic";

export function Tool({ label, icon, onPress, main, disabled, selected, size = 21 }: {
  label: string; icon: IconName; onPress: () => void; main?: boolean; disabled?: boolean; selected?: boolean; size?: number;
}) {
  const { primary, tint } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, selected }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.tool, { backgroundColor: main ? primary : selected ? tint : colors.light },
        disabled && ui.disabled, pressed && ui.pressed]}>
      <Icon name={icon} size={size} color={main ? colors.dark : selected ? primary : colors.ink} />
    </Pressable>
  );
}

export function Search({ value, onChange, label }: { value: string; onChange: (text: string) => void; label: string }) {
  return (
    <View style={s.search}>
      <Icon name="search" size={18} color={colors.muted} />
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange}
        maxLength={80} style={s.input} placeholder={label} autoCapitalize="none" autoCorrect={false}
        placeholderTextColor={colors.muted} returnKeyType="search" keyboardAppearance="dark" />
      {!!value && <Tool icon="close" size={17} label="Clear search" onPress={() => onChange("")} />}
    </View>
  );
}

export function RoomAvatar({ room, size = 54 }: { room: Room; size?: number }) {
  const { accent, tint } = useTheme();
  return room.peer
    ? <Photo bucket="avatars" avatar colorful path={room.avatar} name={room.name} size={size} />
    : <View style={[s.tool, { backgroundColor: tint, width: size, height: size, borderRadius: size / 2 }]}>
        <Icon name={room.c.type === "clan" ? "shield" : room.c.type === "club" ? "community" : "globe"}
          color={accent} size={size * 0.48} />
      </View>;
}

export function Composer({ value, onChange, send, busy, placeholder, limit = 2000, leading }: {
  value: string; onChange: (value: string) => void; send: () => void; busy: boolean;
  placeholder: string; limit?: number; leading?: ReactNode;
}) {
  const { primary } = useTheme();
  return (
    <View style={s.compose}>
      {leading}
      <TextInput accessibilityLabel={placeholder} value={value} onChangeText={onChange}
        editable={!busy} multiline maxLength={limit} placeholder={placeholder}
        placeholderTextColor={colors.muted} selectionColor={primary} keyboardAppearance="dark"
        style={[s.input, s.field]} />
      <Tool main disabled={busy || !value.trim()} label="Send" icon="send" onPress={send} />
    </View>
  );
}

export function Report({ id, kind }: { id: string; kind: "post" | "message" | "comment" }) {
  const [reason, setReason] = useState("");
  const a = useAction();
  return (
    <View style={{ gap: 12 }}>
      <Field label={"Report " + kind + " to moderators"} value={reason}
        onChange={setReason} maxLength={1000} multiline />
      <Button disabled={a.busy || !!a.message || reason.trim().length < 3}
        onPress={() => void a.run(() => kind === "message"
          ? rpc("pc_report_message", { p_message_id: id, p_reason: reason.trim() })
          : rpc("pc_report_content", { p_id: id, p_comment: kind === "comment", p_reason: reason.trim() }),
        "Report sent to moderators.")}>Send report</Button>
      <Feedback state={a} />
    </View>
  );
}

export function LoadState({ state, kind }: {
  state: { data?: unknown; error: string; loading: boolean; reload: () => void };
  kind?: SkeletonKind;
}) {
  if (state.error) return (
    <View style={s.inset}>
      <Feedback state={state} />
      <Button secondary onPress={state.reload}>Try again</Button>
    </View>
  );
  return state.data === undefined && state.loading ? <View style={s.inset}><Skeleton kind={kind} /></View> : null;
}

// A realtime event or a tab becoming visible also refreshes its data.
// Only a deliberate pull should move the list to reveal a refresh control.
export function usePullRefresh(loading: boolean, reload: () => void) {
  const [pull, setPull] = useState<"idle" | "requested" | "refreshing">("idle");
  if (pull === "requested" && loading) setPull("refreshing");
  if (pull === "refreshing" && !loading) setPull("idle");
  return {
    refreshing: pull !== "idle",
    onRefresh: () => {
      setPull("requested");
      reload();
    },
  };
}

// Preserve the list while expanding or refreshing. Reload the visible window
// in order so edits, new messages and moderator removals stay in sync.
export function useWindowed<T extends { id: string }>(
  key: string, size: number, tables: string[],
  read: (offset: number, count: number) => Promise<T[]>, maxOffset = Infinity, batchSize = 1000,
) {
  const count = useRef(size);
  const query = useData(key, async () => {
    const rows = new Map<string, T>();
    let more = false;
    const requested = count.current;
    for (let offset = 0; offset < requested && offset <= maxOffset; offset += batchSize) {
      const length = Math.min(batchSize, requested - offset);
      const page = await read(offset, length);
      for (const row of page) rows.set(row.id, row);
      more = page.length === length && offset + length <= maxOffset;
      if (!more) break;
    }
    return { rows: [...rows.values()], more };
  }, tables);
  return { ...query, more: () => {
    if (query.loading || !query.data?.more) return;
    count.current += size;
    query.reload();
  } };
}

export const s = StyleSheet.create({
  page: { width: "100%", maxWidth: 720, alignSelf: "center", flex: 1 },
  flex: { flex: 1 },
  inset: { paddingHorizontal: 17, gap: 12, paddingVertical: 14 },
  bar: { flexDirection: "row", alignItems: "center", gap: 11 },
  tool: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  search: {
    flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: colors.light,
    paddingLeft: 14, borderRadius: 24, minHeight: 46, borderWidth: 1, borderColor: colors.border,
  },
  input: { color: colors.ink, flex: 1, fontSize: 16, paddingVertical: 10 },
  field: { borderRadius: 22, paddingHorizontal: 16, minHeight: 44, maxHeight: 112, backgroundColor: colors.light },
  compose: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  name: { fontSize: 16, fontWeight: "700", color: colors.ink, letterSpacing: -0.3 },
  empty: { padding: 24, alignItems: "center", gap: 10 },
  separator: { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
});
