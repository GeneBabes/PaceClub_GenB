import { useState } from "react";
import { Alert, Linking, Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { Link, useCanGoBack } from "expo-router";
import type { LocalActivity } from "../activity/model";
import { Icon } from "../components/Icon";
import { useTheme } from "../components/theme";
import { AccountRequired, Button, ui } from "../components/ActivityUI";
import { ActivityScreen } from "../components/Navigation";
import { Skeleton } from "../components/Skeleton";
import { LiveTrail } from "../components/TerritoryTrail";
import { AutoPauseOption, RecordingStats, SplitProgress } from "../components/RecordingStats";
import { RecorderControls } from "../components/RecorderControls";
import { SafetyPrompt } from "../full/safety";
import { RecorderMessage, StartPanel } from "../components/StartPanel";
import { useAuth } from "../providers/AuthProvider";
import { useRecorder } from "../providers/RecorderProvider";

function RecorderLinks() {
  const canGoBack = useCanGoBack();
  return (
    <View>
      <Link href="/activities" style={ui.link}>Saved activities & uploads</Link>
      {!canGoBack && <Link href="/hub/home" replace style={ui.link}>Back to Home</Link>}
      <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()}>
        <Text style={ui.link}>Open phone settings</Text>
      </Pressable>
    </View>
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
    <ActivityScreen section="record" recorder footer={<RecorderControls locked={locked} setLocked={setLocked} />}>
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
        <LiveTrail activity={a} height={mapHeight} points={r.points} />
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
            {Platform.OS === "android" && " Allow notifications to see when GPS is recording."}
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
    </ActivityScreen>
  );
}

function StartScreen() {
  return (
    <ActivityScreen section="record" recorder>
      <RecorderMessage />
      <StartPanel />
      <RecorderLinks />
    </ActivityScreen>
  );
}

export default function RecordScreen() {
  const { session, ready } = useAuth();
  const { activity, ready: restored, fatal } = useRecorder();
  if (!ready || (session && !restored && !fatal)) return (
    <ActivityScreen section="record" recorder><Skeleton kind="record" label="Restoring recorder" /></ActivityScreen>
  );
  if (!session) return <AccountRequired />;
  return activity ? <LiveRecorder key={activity.id} activity={activity} /> : <StartScreen />;
}
