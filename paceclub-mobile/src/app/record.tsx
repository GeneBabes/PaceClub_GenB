import { useState } from "react";
import { Alert, Linking, Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { Link, useCanGoBack } from "expo-router";
import type { ActivityType, LocalActivity } from "../activity/model";
import { Icon } from "../components/Icon";
import { colors, useTheme } from "../components/theme";
import { AccountRequired, Button, RouteTrace, Screen, ui } from "../components/ActivityUI";
import { AutoPauseOption, RecordingStats, SplitProgress } from "../components/RecordingStats";
import { RecorderControls } from "../components/RecorderControls";
import { SafetyPrompt } from "../full/safety";
import { Choices } from "../full/ui";
import { useData, checked, db, rpc } from "../full/data";
import type { Club, Challenge } from "../full/types";
import { useAuth } from "../providers/AuthProvider";
import { useRecorder } from "../providers/RecorderProvider";

function RecorderLinks() {
  const canGoBack = useCanGoBack();
  return (
    <View>
      <Link href="/activities" style={ui.link}>Saved activities & uploads</Link>
      {!canGoBack && <Link href="/hub/home" replace style={ui.link}>Back to overview</Link>}
      <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()}>
        <Text style={ui.link}>Open phone settings</Text>
      </Pressable>
    </View>
  );
}

function RecorderMessage() {
  const r = useRecorder();
  return (
    <>
      {!r.ready && !r.fatal && <Text style={ui.text}>Loading saved activities…</Text>}
      {!!r.message && (
        <Text accessibilityLiveRegion="polite" style={[ui.note, ui.error]}>{r.message}</Text>
      )}
      {r.fatal && <Button secondary onPress={r.reload}>Reload saved activity</Button>}
    </>
  );
}

function LiveRecorder({ activity: a }: { activity: LocalActivity }) {
  const r = useRecorder();
  const { accent, tint } = useTheme();
  const { height } = useWindowDimensions();
  const mapHeight = Math.max(205, Math.min(400, Math.round(height * 0.34)));
  const [locked, setLocked] = useState(false);
  const disabled = locked || r.busy || !r.ready || r.fatal;
  const paused = a.phase === "paused";
  return (
    <Screen recorder footer={<RecorderControls locked={locked} setLocked={setLocked} />}>
      <RecorderMessage />
      <RecordingStats activity={a} points={r.points} />
      {paused && <Text style={ui.note}>{a.pauseReason}</Text>}
      {a.autoPaused && (
        <Text style={ui.note}>Move to resume, or turn off Auto-pause to restart the timer now.</Text>
      )}
      {!paused && a.tracking === "foreground" && (
        <Text style={[ui.note, ui.error]}>Screen-only recording. Keep PaceClub open and your screen on.</Text>
      )}
      {r.points.length ? (
        <RouteTrace live height={mapHeight} points={r.points} />
      ) : (
        <View style={[ui.card, { minHeight: mapHeight, justifyContent: "center", alignItems: "center" }]}>
          <View style={{ padding: 18, backgroundColor: tint, borderRadius: 40 }}>
            <Icon name="locate" size={30} color={accent} />
          </View>
          <Text style={ui.label}>{paused ? "No GPS points yet" : "Looking for a GPS signal"}</Text>
          <Text style={[ui.caption, { textAlign: "center" }]}>
            {paused ? "Resume to start mapping your route." : "Step into an open area to get a clearer signal."}
          </Text>
        </View>
      )}
      <SplitProgress activity={a} />
      <View style={ui.card}>
        <AutoPauseOption value={!!a.autoPause} disabled={disabled} onChange={r.toggleAutoPause} />
        {!paused && a.tracking === "background" && (
          <Text style={ui.caption}>
            GPS stays on with the screen locked. Leave PaceClub in Recents. Pause or finish to stop GPS.
          </Text>
        )}
        <Text style={ui.caption}>
          Current {a.type === "ride" ? "speed" : "pace"} uses up to 30 seconds of recent movement.
          Gaps in the route show pauses or missing GPS points.
        </Text>
      </View>
      <SafetyPrompt />
      <Button disabled={disabled} danger onPress={() =>
        Alert.alert("Discard this activity?", "This removes the activity and its route from this phone.", [
          { text: "Keep", style: "cancel" },
          { text: "Discard", style: "destructive", onPress: () => void r.discard(a.id) },
        ])
      }>
        Discard activity
      </Button>
      <RecorderLinks />
    </Screen>
  );
}

function StartScreen() {
  const { session } = useAuth();
  const recorder = useRecorder();
  const disabled = recorder.busy || !recorder.ready || recorder.fatal;
  const [autoPause, setAutoPause] = useState(false);
  const { primary, accent } = useTheme();
  const [club, setClub] = useState(""),
    [challenge, setChallenge] = useState("");
  const choices = useData("record-options", async () => ({
    clubs: (await rpc<Club[]>("pc_club_directory")).filter((c) => c.my_role),
    challenges: checked(
      await db
        .from("challenges")
        .select("*")
        .eq("status", "open")
        .gt("ends_at", new Date().toISOString()),
    ) as Challenge[],
    joined: checked(
      await db
        .from("challenge_participants")
        .select("challenge_id")
        .eq("user_id", session!.user.id),
    ) as { challenge_id: string }[],
  }));
  const [type, setType] = useState<ActivityType>("walk");
  return (
    <Screen recorder>
      <Text style={[ui.eyebrow, { color: accent }]}>ONE STEP AT A TIME</Text>
      <Text style={ui.title}>Let’s get moving.</Text>
      <RecorderMessage />
      <View style={ui.card}>
        <Text style={ui.heading}>Choose your activity</Text>
        <View style={ui.row}>
          {(["walk", "run", "ride"] as const).map((value) => (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked: type === value, disabled }}
              disabled={disabled}
              onPress={() => {
                setType(value);
                setChallenge("");
              }}
              style={({ pressed }) => [
                ui.button,
                { flexGrow: 1, flexBasis: 68, gap: 7, paddingHorizontal: 6 },
                type === value ? { backgroundColor: primary } : ui.secondary,
                disabled && ui.disabled,
                pressed && ui.pressed,
              ]}
            >
              <Icon name={value} color={type === value ? colors.dark : colors.ink} size={24} />
              <Text
                style={[ui.buttonText, type !== value && ui.secondaryText]}
              >
                {value[0].toUpperCase() + value.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>
        <Choices
          label="Credit a club (optional)"
          value={club}
          onChange={(v) => {
            setClub(v);
            setChallenge("");
          }}
          options={[
            { id: "", label: "Personal" },
            ...(choices.data?.clubs || []).map((c) => ({
              id: c.id,
              label: c.name,
            })),
          ]}
        />
        <Choices
          label="Joined challenge (optional)"
          value={challenge}
          onChange={setChallenge}
          options={[
            { id: "", label: "No challenge" },
            ...(choices.data?.challenges || [])
              .filter(
                (c) =>
                  c.activity_type === type &&
                  (!c.club_id || c.club_id === club) &&
                  choices.data?.joined.some((j) => j.challenge_id === c.id),
              )
              .map((c) => ({ id: c.id, label: c.title })),
          ]}
        />
        {!!choices.error && (
          <Text style={ui.note}>
            {choices.error} You can still record a personal activity offline.
          </Text>
        )}
        <AutoPauseOption value={autoPause} disabled={disabled} onChange={setAutoPause} />
        <Text style={ui.caption}>
          {Platform.OS === "ios"
            ? "Choose Always for location access to record with the screen locked. GPS is used only during an activity you start."
            : "GPS starts with your activity and continues with the screen off. Allow notifications to see when recording is active."}
        </Text>
        <Button
          disabled={disabled}
          style={{ minHeight: 56 }}
          onPress={() => void recorder.start(type, {
            autoPause, clubId: club || null, challengeId: challenge || null,
          })}>
          {recorder.busy ? "Starting…" : `Start ${type}`}
        </Button>
      </View>
      <RecorderLinks />
    </Screen>
  );
}

export default function RecordScreen() {
  const { session, ready } = useAuth();
  const { activity } = useRecorder();
  if (!ready) return <Screen recorder><Text style={ui.text}>Loading your account…</Text></Screen>;
  if (!session) return <AccountRequired />;
  return activity ? <LiveRecorder key={activity.id} activity={activity} /> : <StartScreen />;
}
