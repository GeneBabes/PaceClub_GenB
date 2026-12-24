import { useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { changeSelection, eligibleChallenges, type StartSelection } from "../activity/device";
import type { RecordingOptions } from "../activity/model";
import { checked, db, rpc, useData } from "../full/data";
import type { Challenge, Club } from "../full/types";
import { Choices } from "../full/ui";
import { useAuth } from "../providers/AuthProvider";
import { useRecorder } from "../providers/RecorderProvider";
import { Button, ui } from "./ActivityUI";
import { Icon } from "./Icon";
import { Skeleton } from "./Skeleton";
import { AutoPauseOption } from "./RecordingStats";
import { colors, useTheme } from "./theme";

export function RecorderMessage() {
  const r = useRecorder();
  return (
    <>
      {!r.ready && !r.fatal && <Skeleton kind="line" label="Restoring recordings" />}
      {!!r.message && <Text accessibilityLiveRegion="polite" style={[ui.note, ui.error]}>{r.message}</Text>}
      {r.fatal && <Button secondary onPress={r.reload}>Reload saved activity</Button>}
    </>
  );
}

function ClubChoices({ selection, update }: {
  selection: StartSelection; update: (value: StartSelection) => void;
}) {
  const { session } = useAuth();
  const { type, club, challenge } = selection;
  const q = useData("record-options", async () => {
    const [clubs, open, mine] = await Promise.all([
      rpc<Club[]>("pc_club_directory"),
      db.from("challenges").select("*").eq("status", "open").gt("ends_at", new Date().toISOString()),
      db.from("challenge_participants").select("challenge_id").eq("user_id", session!.user.id),
    ]);
    const ids = new Set((checked(mine) as { challenge_id: string }[]).map(row => row.challenge_id));
    return { clubs: clubs.filter(c => c.my_role), joined: (checked(open) as Challenge[]).filter(c => ids.has(c.id)),
      checkedAt: Date.now() };
  });
  const clubs = q.data?.clubs ?? [];
  const eligible = q.data ? eligibleChallenges(type, club, q.data.joined, q.data.checkedAt) : [];
  return (
    <View style={{ gap: 14 }}>
      {q.loading && !q.data && <Skeleton label="Loading clubs and challenges" />}
      {q.error ? <>
        <Text style={ui.caption}>Couldn’t load your clubs and challenges. Personal recording works offline.</Text>
        <Button secondary onPress={q.reload}>Retry options</Button>
      </> : null}
      {!!clubs.length && <Choices label="Credit a club" value={club?.id ?? ""}
        onChange={id => update(changeSelection(selection, { club: clubs.find(c => c.id === id) ?? null }))}
        options={[{ id: "", label: "Personal" }, ...clubs.map(c => ({ id: c.id, label: c.name }))]} />}
      {q.data && (eligible.length ? <Choices label="Joined challenge" value={challenge?.id ?? ""}
        onChange={id => update({ ...selection, challenge: eligible.find(c => c.id === id) ?? null })}
        options={[{ id: "", label: "No challenge" }, ...eligible.map(c => ({ id: c.id, label: c.title }))]} />
        : <Text style={ui.caption}>No joined challenge matches this {type}.</Text>)}
      {(club || challenge) && <Button secondary onPress={() => update({ type, club: null, challenge: null })}>
        Clear club and challenge
      </Button>}
    </View>
  );
}

// Both Home and the standalone recorder use the same choices. Only an
// explicit tap on Start requests location or writes a new recording.
export function StartPanel({ onStarted }: { onStarted?: () => void }) {
  const r = useRecorder();
  const { primary, accent, tint } = useTheme();
  const [selection, setSelection] = useState<StartSelection>({ type: "walk", club: null, challenge: null });
  const [autoPause, setAutoPause] = useState(false);
  const [options, setOptions] = useState(false);
  const [error, setError] = useState("");
  const { type, club, challenge } = selection;
  const disabled = r.busy || !!r.activity || !r.ready || r.fatal;
  function update(value: StartSelection) {
    setSelection(value);
    setError("");
  }
  async function start() {
    if (disabled) return;
    if (challenge && !eligibleChallenges(type, club, [challenge], Date.now()).length) {
      setError("This challenge has ended. Choose another or clear it to start.");
      setOptions(true);
      return;
    }
    const settings: RecordingOptions = { autoPause, clubId: club?.id ?? null, challengeId: challenge?.id ?? null };
    if (await r.start(type, settings)) onStarted?.();
  }
  return (
    <View style={[ui.card, styles.panel]}>
      <View style={ui.between}>
        <Text style={ui.heading}>Choose an activity</Text>
        <View accessible={false} pointerEvents="none">
          <Svg width={76} height={32} viewBox="0 0 76 32">
            <Path d="M5 25C19 26 14 5 26 6S36 32 48 23L69 6" stroke={accent} strokeWidth={2.5} fill="none" strokeLinecap="round" />
            <Circle cx={5} cy={25} r={4} stroke={primary} strokeWidth={2} fill={colors.canvas} />
            <Circle cx={69} cy={6} r={6} fill={tint} /><Circle cx={69} cy={6} r={3.5} fill={primary} />
          </Svg>
        </View>
      </View>
      <View style={styles.row}>
        {(["walk","run","ride"] as const).map(value => {
          const selected = type === value;
          return (
            <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled }}
              disabled={disabled} onPress={() => update(changeSelection(selection, { type: value }))}
              style={({ pressed }) => [styles.sport, selected && { borderColor: primary, backgroundColor: tint },
                disabled && ui.disabled, pressed && ui.pressed]}>
              <Icon name={value} color={selected ? accent : colors.muted} size={29} />
              <Text style={[ui.label, { color: selected ? accent : colors.ink }]}>{value[0].toUpperCase() + value.slice(1)}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: options, disabled }}
        disabled={disabled} style={styles.row} onPress={() => setOptions(!options)}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={ui.label}>Recording options</Text>
          <Text style={ui.caption}>Auto-pause {autoPause ? "on" : "off"} · {club?.name ?? "Personal"}
            {challenge ? " · " + challenge.title : ""}</Text>
        </View>
        <Icon name={options ? "down" : "chevron"} size={18} color={accent} />
      </Pressable>
      {options && <View style={styles.options}>
        <AutoPauseOption value={autoPause} disabled={disabled} onChange={setAutoPause} />
        <ClubChoices selection={selection} update={update} />
      </View>}
      {!!error && <Text style={ui.error}>{error}</Text>}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled, busy: r.busy }}
        onPress={() => void start()} disabled={disabled}
        style={({ pressed }) => [ui.button, styles.start, { backgroundColor: primary }, disabled && ui.disabled, pressed && ui.pressed]}>
        <Icon name="play" filled color={colors.dark} size={22} />
        <Text style={[ui.buttonText, { fontSize: 18 }]}>{r.busy ? "Starting…" : "Start " + type}</Text>
      </Pressable>
      <View style={styles.hint}>
        <Icon name="locate" color={accent} size={16} />
        <Text style={[ui.caption, { flex: 1 }]}>
          {Platform.OS === "ios" ? "Choose Always for screen-off GPS." : "GPS starts when you tap Start."}
          {" "}Record offline and submit later.
        </Text>
      </View>
      {type !== "ride" && <View style={styles.hint}>
        <Icon name="flag" color={colors.success} size={16} />
        <Text style={[ui.caption, { flex: 1 }]}>Loops are detected automatically. Choose what to claim at the finish.</Text>
      </View>}
      {!!onStarted && !!r.message && !r.fatal && <Button secondary onPress={() => void Linking.openSettings()}>Open phone settings</Button>}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 16, gap: 13 },
  row: { flexDirection: "row", gap: 9, alignItems: "center", minHeight: 46 },
  sport: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 86, paddingVertical: 11,
    borderRadius: 15, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.light, gap: 7 },
  options: { gap: 16, borderTopWidth: 1, borderColor: colors.border, paddingTop: 16 },
  start: { flexDirection: "row", gap: 9, minHeight: 59, borderRadius: 18 },
  hint: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
});
