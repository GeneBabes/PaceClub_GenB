import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { Link, router, useLocalSearchParams } from "expo-router";
import { submissionProblem, type LocalActivity, type Point } from "../../activity/model";
import { localStore } from "../../activity/store";
import { ActivityDetailsCard } from "../../components/ActivityDetails";
import { AccountRequired, Button, ui } from "../../components/ActivityUI";
import { ActivityScreen } from "../../components/Navigation";
import { Skeleton } from "../../components/Skeleton";
import { FinishSummary } from "../../components/FinishSummary";
import { TrailReview } from "../../components/TerritoryTrail";
import { KilometreSplits } from "../../components/RecordingStats";
import { ActivityVerification } from "../../full/ActivityVerification";
import { useAuth } from "../../providers/AuthProvider";
import { useRecorder } from "../../providers/RecorderProvider";

export default function ReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, ready } = useAuth();
  const r = useRecorder();
  const a = r.activities.find(item => item.id === id && item.userId === session?.user.id);
  if (ready && !session) return <AccountRequired />;
  if (!ready || !r.ready)
    return (
      <ActivityScreen section="summary">
        {r.fatal ? <>
          <Text style={[ui.note, ui.error]}>{r.message || "Couldn't restore this activity."}</Text>
          <Button onPress={r.reload}>Reload</Button>
        </> : <>
          <Skeleton label="Loading activity summary" />
          <Skeleton kind="map" label="Loading route" />
        </>}
      </ActivityScreen>
    );
  if (!a)
    return (
      <ActivityScreen section="summary">
        <Text style={ui.heading}>Activity not found on this phone.</Text>
        <Link href="/activities" style={ui.link}>
          Back to saved activities
        </Link>
      </ActivityScreen>
    );
  if (a.phase !== "finished")
    return (
      <ActivityScreen section="summary">
        <Text style={ui.heading}>This activity is still in progress.</Text>
        <Link href="/record" style={ui.link}>
          Return to recorder
        </Link>
      </ActivityScreen>
    );
  return <Summary key={a.userId + a.id} activity={a} />;
}

function Summary({ activity: a }: { activity: LocalActivity }) {
  const r = useRecorder();
  const [points, setPoints] = useState<Point[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let live = true;
    void localStore.points(a.userId, a.id)
      .then(route => {
        if (!live) return;
        if (route.length !== a.pointCount || route.some((p, i) => p.sample !== i)) {
          setError("The saved route is incomplete. Keep the activity on this phone.");
          return;
        }
        setPoints(route);
      })
      .catch(() => {
        if (live) setError("Could not load this route from your phone.");
      });
    return () => { live = false; };
  }, [a.userId, a.id, a.pointCount, reload]);
  const problem = submissionProblem(a);
  function discard() {
    Alert.alert(
      "Discard this activity?",
      "This removes the local route, details and saved photo. This cannot be undone.",
      [
        { text: "Keep", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: () => void r.discard(a.id)
          .then(removed => { if (removed) router.replace("/activities"); }) },
      ],
    );
  }
  return (
    <ActivityScreen section="summary">
      <FinishSummary activity={a} activities={r.activities} />
      {error ? (
        <>
          <Text style={[ui.note, ui.error]}>{error}</Text>
          <Button secondary onPress={() => { setError(""); setReload(n => n + 1); }}>Retry route</Button>
        </>
      ) : points ? <TrailReview activity={a} points={points} /> : <Skeleton kind="map" label="Loading route" />}
      <ActivityDetailsCard activity={a} editing={editing} onEdit={setEditing} />
      <KilometreSplits activity={a} />
      {!!r.message && <Text style={[ui.note, ui.error]}>{r.message}</Text>}
      {a.sync === "synced" ? (
        !editing && <ActivityVerification activity={a} />
      ) : a.sync === "queued" ? (
        <View style={ui.card}>
          <Text accessibilityLiveRegion="polite" style={ui.text}>
            {r.syncing
              ? "Uploading your recorded route…"
              : "Saved on this phone. Upload will retry when PaceClub is open and you’re online."}
          </Text>
          {!!a.syncError && <Text style={[ui.note, ui.error]}>{a.syncError}</Text>}
          <Button disabled={r.syncing} onPress={() => void r.retry()}>
            {r.syncing ? "Uploading…" : "Retry upload"}
          </Button>
        </View>
      ) : !editing && (
        <>
          <View style={ui.card}>
            <Text style={ui.heading}>Saved on this phone</Text>
            <Text style={ui.text}>
              Submit sends your GPS route to PaceClub for verification. Your title, description and photo stay on this phone.
              You can choose to share a post after verification.
            </Text>
            {!!problem && <Text style={ui.note}>{problem}</Text>}
            <Button disabled={r.busy || !!problem || !points || !!error} onPress={() => void r.submit(a.id)}>
              Submit for verification
            </Button>
            <Button secondary disabled={r.busy} onPress={() => router.replace("/activities")}>
              Keep on this phone
            </Button>
          </View>
          <Button danger disabled={r.busy} onPress={discard}>Discard from phone</Button>
        </>
      )}
      {!editing && (
        <View>
          {a.sync !== "draft" && <Link href="/activities" style={ui.link}>Back to saved activities</Link>}
          <Link href="/record" style={ui.link}>{r.activity ? "Return to recorder" : "Record another activity"}</Link>
        </View>
      )}
    </ActivityScreen>
  );
}
