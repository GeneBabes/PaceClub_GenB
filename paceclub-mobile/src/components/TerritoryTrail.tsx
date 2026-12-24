import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { detectLoops, landSize, loopTracker, type TrailLoop } from "../activity/loops";
import { longerLoop } from "../activity/claims";
import { submissionProblem, type LocalActivity, type Point } from "../activity/model";
import { useRecorder } from "../providers/RecorderProvider";
import { Button, RouteTrace, ui } from "./ActivityUI";
import { FinishRoute } from "./FinishSummary";
import { Icon } from "./Icon";
import { colors, useTheme } from "./theme";

type Props = { activity: LocalActivity; points: Point[] };
const quantity = (n: number) => n + (n === 1 ? " loop" : " loops");

function LoopBanner({ count, last }: { count: number; last: TrailLoop }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(progress, { toValue: 1, duration: 330, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [progress]);
  return (
    <Animated.View style={[styles.banner, { opacity: progress, transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [7, 0] }) },
    ] }]}>
      <Icon name="flag" color={colors.success} />
      <View style={{ flex: 1 }}>
        <Text accessibilityLiveRegion="polite" style={[ui.label, { color: colors.success }]}>
          {quantity(count)} closed · latest ≈ {landSize(last.area)}
        </Text>
        <Text style={ui.caption}>Keep moving or finish to review your land.</Text>
      </View>
    </Animated.View>
  );
}

// LiveRecorder is keyed by activity. Rebuild if SQLite gives us a new
// checkpoint after a background session, otherwise append only fresh fixes.
export function LiveTrail({ activity: a, points, height }: Props & { height: number }) {
  const cursor = useRef<{ previous: Point[]; tracker: ReturnType<typeof loopTracker> } | null>(null);
  const [loops, setLoops] = useState<TrailLoop[]>([]);
  useEffect(() => {
    if (a.type === "ride") return;
    let state = cursor.current;
    if (!state || state.previous.length > points.length ||
        state.previous.at(-1) !== points[state.previous.length - 1]) {
      state = { previous: [], tracker: loopTracker(a.type) };
      cursor.current = state;
    }
    for (let i = state.previous.length; i < points.length; i++) state.tracker.append(points[i]);
    state.previous = points;
    setLoops(state.tracker.loops());
  }, [a.type, points]);
  if (a.type === "ride") return <RouteTrace live height={height} points={points} />;
  const last = loops[loops.length - 1];
  return (
    <View style={{ gap: 8 }}>
      <RouteTrace live height={height} points={points} loops={loops} />
      {last ? <LoopBanner key={loops.length} count={loops.length} last={last} /> : (
        <View style={ui.row}>
          <Icon name="flag" size={17} color={colors.success} />
          <Text style={[ui.caption, { flex: 1 }]}>
            {a.gpsIssue || (a.lastAccuracyM ?? 0) > 15
              ? "Waiting for a clearer signal to trace territory."
              : "Close a loop within 15 m of your trail to preview land. Claiming is optional."}
          </Text>
        </View>
      )}
    </View>
  );
}

export function TrailReview({ activity: a, points }: Props) {
  const r = useRecorder();
  const { accent, tint } = useTheme();
  const loops = useMemo(() => detectLoops(a.type, points).map((l,i) => ({ ...l, number: i+1 })), [a.type, points]);
  const claim = a.territory;
  const extension = longerLoop(claim, loops);
  const [preview, setPreview] = useState(false);
  const [excluded, setExcluded] = useState<number[]>(() => loops.flatMap((l,i) =>
    claim && !claim.ranges.some(([lo,hi]) => lo === l.range[0] && hi === l.range[1]) ? [i] : []));
  const locked = claim && !["blocked", "rejected"].includes(claim.status);
  // Keep showing the saved selection until the owner explicitly previews
  // a wider loop. Reconstruct older previews only over their saved samples.
  const saved = useMemo(() => {
    if (!locked || !claim) return [];
    return claim.ranges.flatMap(([lo, hi], i) => {
      const match = loops.find(l => l.range[0] === lo && l.range[1] === hi);
      if (match) return [match];
      const previous = detectLoops(a.type, points.slice(lo, hi + 1)).find(l => l.range[1] === hi);
      return previous ? [{ ...previous, number: i + 1 }] : [];
    });
  }, [a.type, claim, locked, loops, points]);
  const selected = preview && extension ? [extension] : locked ? saved : loops.filter((_, i) => !excluded.includes(i));
  if (a.type === "ride") return <FinishRoute points={points} />;
  const problem = submissionProblem(a);
  const queued = claim?.status === "queued";
  function confirm() {
    const upload = a.sync === "draft" ? "This also sends your private GPS recording to PaceClub for verification. " : "";
    Alert.alert("Claim " + quantity(selected.length) + "?", upload +
      "Members will see your name and the approximate boundaries. These can reveal places you visit. " +
      "Only selected loops will be checked. Once accepted, you can’t add more from this activity.", [
      { text: "Cancel", style: "cancel" },
      { text: "Claim territory", onPress: () => void r.claim(a.id, selected.map(l => l.range)) },
    ]);
  }
  return (
    <>
      {extension && claim?.area != null && (
        <View style={{ gap: 8 }}>
          <Text style={ui.heading}>Longer loop found</Text>
          <Text style={ui.caption}>Compare your original capture with the longer return along your trail.</Text>
          <View style={ui.row}>
            <Button secondary={preview} onPress={() => setPreview(false)}>Original · {landSize(claim.area)}</Button>
            <Button secondary={!preview} onPress={() => setPreview(true)}>Preview · ≈ {landSize(extension.area)}</Button>
          </View>
        </View>
      )}
      <FinishRoute points={points} loops={selected} />
      {extension && preview && (
        <View style={ui.card}>
          <Text style={ui.label}>Longer loop preview · ≈ {landSize(extension.area)}</Text>
          <Text style={ui.text}>
            Update this month’s capture once. PaceClub checks your GPS again and keeps later players’ claims in place.
          </Text>
          <Button disabled={r.busy} onPress={() => Alert.alert("Extend your territory?",
            "Members will see the larger approximate boundary with your name. This updates the original claim and cannot be undone here.", [
              { text: "Cancel", style: "cancel" },
              { text: "Extend loop", onPress: () => void r.extendLoop(a, extension.range) },
            ])}>Extend loop</Button>
          <Button secondary onPress={() => setPreview(false)}>Keep original</Button>
        </View>
      )}
      {!loops.length && !claim ? (
        <Text style={ui.caption}>
          No closed loops detected. Enclose at least 100 m² and return within 15 m of your trail.
          Pauses and gaps break the trail.
        </Text>
      ) : (
        <View style={[ui.card, { borderColor: "#64d9b650" }]}>
          <View style={ui.row}>
            <Icon name="flag" color={colors.success} size={18} />
            <Text style={[ui.eyebrow, { color: colors.success }]}>TERRITORY</Text>
          </View>
          <Text accessibilityLiveRegion="polite" style={ui.heading}>
            {queued ? "Claim queued" : claim?.status === "expired" ? "Map closed for this walk or run"
              : claim?.status === "accepted" ? "Captured · " + landSize(claim.area ?? 0)
              : claim?.status === "reversed" ? "Claim reversed" : quantity(loops.length) + " detected"}
          </Text>
          {!!claim?.note && <Text style={ui.text}>{claim.note}</Text>}
          {queued && <>
            <Text style={ui.text}>
              {quantity(claim.ranges.length)} selected. Your phone will retry when PaceClub is open and online after upload.
            </Text>
            <Button secondary disabled={r.syncing} onPress={() => void r.retry()}>Retry now</Button>
          </>}
          {!locked && <>
            <Text style={ui.text}>
              Choose which loops to claim. Green shows your selection. Overlapping ground counts once.
              You can also save or submit the activity below without claiming.
            </Text>
            {loops.map((loop, i) => {
              const checked = !excluded.includes(i);
              return (
                <Pressable key={loop.range.join("-")} accessibilityRole="checkbox" accessibilityState={{ checked }}
                  onPress={() => setExcluded(items => checked ? [...items, i] : items.filter(n => n !== i))}
                  style={[styles.option, checked && { backgroundColor: tint }]}>
                  <View style={[styles.box, checked && { borderColor: accent }]}>
                    {checked && <Icon name="check" size={15} color={accent} />}
                  </View>
                  <Text style={[ui.label, { flex: 1 }]}>Loop {i + 1}</Text>
                  <Text style={ui.label}>≈ {landSize(loop.area)}</Text>
                </Pressable>
              );
            })}
            <Button disabled={!selected.length || !!problem || r.busy} onPress={confirm}>
              {a.sync === "draft" ? "Submit & claim " : "Claim "}{quantity(selected.length)}
            </Button>
            {!!problem && <Text style={ui.note}>{problem}</Text>}
          </>}
          {claim?.status === "accepted" && <Text style={ui.caption}>Area at capture. See the map for current ownership.</Text>}
          <Link href="/hub/territory" style={ui.link}>View territory map</Link>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 14, padding: 12, gap: 11, backgroundColor: "#19645053", flexDirection: "row", alignItems: "center" },
  option: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, borderRadius: 13,
    backgroundColor: colors.light, paddingHorizontal: 13 },
  box: { width: 21, height: 21, borderRadius: 7, borderWidth: 1.5, borderColor: colors.muted,
    alignItems: "center", justifyContent: "center" },
});
