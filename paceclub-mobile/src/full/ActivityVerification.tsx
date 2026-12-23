import { useState } from "react";
import { Text, View } from "react-native";
import { Link } from "expo-router";
import { duration, type LocalActivity } from "../activity/model";
import { Icon } from "../components/Icon";
import { colors } from "../components/theme";
import { ActivityPost } from "./ActivityPost";
import { checked, db, km, rpc, useData } from "./data";
import type { Dashboard, RemoteActivity } from "./types";
import { Button, Card, Feedback, ui } from "./ui";

function VerifiedBests({ activity: a }: { activity: LocalActivity }) {
  const q = useData("verified-bests-" + a.id, async () => {
    const { bests } = await rpc<Dashboard>("pc_dashboard", { p_type: a.type });
    return bests.filter(e => e.activity_id === a.id && e.elapsed_seconds === e.best_seconds)
      .sort((x, y) => x.distance_m - y.distance_m);
  });
  if (q.error) return <Button secondary onPress={q.reload}>Retry verified bests</Button>;
  if (!q.data?.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <View style={ui.row}>
        <Icon name="trophy" color={colors.warning} />
        <Text style={ui.label}>Verified personal bests</Text>
      </View>
      {q.data.map(e => (
        <View style={ui.between} key={e.distance_m}>
          <Text style={ui.text}>{e.distance_m / 1000} km</Text>
          <Text style={ui.label}>{duration(e.elapsed_seconds)}</Text>
        </View>
      ))}
      <Text style={ui.caption}>Best times set or matched on this date, measured from the first uninterrupted GPS segment.</Text>
    </View>
  );
}

export function ActivityVerification({ activity: a }: { activity: LocalActivity }) {
  const [sharing, setSharing] = useState(false);
  const [saved, setSaved] = useState(false);
  const q = useData("verification-" + a.id, async () => checked(
    await db.from("activities")
      .select("status,source,distance_m,moving_seconds,verification_note")
      .eq("id", a.id).eq("user_id", a.userId).single(),
  ) as Pick<RemoteActivity, "status" | "source" | "distance_m" | "moving_seconds" | "verification_note">,
  ["activities"]);
  const remote = q.data;
  const verified = remote?.status === "verified";
  const status = remote?.status === "flagged" ? "Flagged for review"
    : remote?.status === "rejected" ? "Activity rejected" : "Awaiting verification";
  return (
    <Card>
      <Text style={ui.eyebrow}>PACECLUB ACCOUNT</Text>
      {remote ? (
        <>
          <Text style={[ui.heading, verified && { color: colors.success }]}>{verified ? "Verified" : status}</Text>
          {verified && (
            <Text style={ui.text}>
              {km(remote.distance_m)} · {duration(remote.moving_seconds ?? 0)} moving time
            </Text>
          )}
          {!!remote.verification_note && <Text style={ui.caption}>{remote.verification_note}</Text>}
          {verified && remote.source === "gps" && <VerifiedBests activity={a} />}
          {verified && remote.source !== "simulation" ? (
            <>
              {!sharing && <Text style={ui.caption}>Sharing is optional. Posts leave out the route and GPS points.</Text>}
              {saved && <Text style={ui.note} accessibilityLiveRegion="polite">Post saved. Open Community to view it.</Text>}
              <Button secondary={sharing} onPress={() => { setSharing(!sharing); setSaved(false); }}>
                {sharing ? "Close post editor" : "Share or edit post"}
              </Button>
              {sharing && (
                <ActivityPost userId={a.userId} activityId={a.id} local={a}
                  onPublished={() => { setSharing(false); setSaved(true); }} />
              )}
              {saved && <Link href="/hub/community" style={ui.link}>View Community</Link>}
            </>
          ) : (
            <>
              <Text style={ui.caption}>Only verified activities can be shared.</Text>
              <Button secondary disabled={q.loading} onPress={q.reload}>Refresh status</Button>
            </>
          )}
        </>
      ) : q.error ? (
        <>
          <Text style={ui.text}>Your local summary is available. Reconnect to check verification and sharing.</Text>
          <Button secondary onPress={q.reload}>Retry verification status</Button>
        </>
      ) : <Feedback state={q} />}
      <Link href={{ pathname: "/hub/[section]", params: { section: "history", review: a.id } }} style={ui.link}>
        Online history & appeals
      </Link>
    </Card>
  );
}
