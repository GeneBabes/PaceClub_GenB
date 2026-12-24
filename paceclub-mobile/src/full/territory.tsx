import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, router } from "expo-router";
import Svg, { Circle, Path } from "react-native-svg";
import { landSize } from "../activity/loops";
import { activityTitle } from "../activity/summary";
import { ActivityMap } from "../components/ActivityMap";
import { Skeleton } from "../components/Skeleton";
import { MonthlyTerritory } from "../components/MonthlyTerritory";
import type { TerritoryMonth } from "../activity/territory-month";
import { Icon } from "../components/Icon";
import { colors, useTheme } from "../components/theme";
import { useRecorder } from "../providers/RecorderProvider";
import { useAccountData } from "./Context";
import { checked, db, date, rpc, useAction, useData } from "./data";
import { Button, Card, Confirm, Feedback, Field, Frame, H, P, ui } from "./ui";
import type { Geometry } from "./types";

type Member = { owner_id: string; display_name: string; area_m2: number };
type Holding = Member & { id: string; boundary_geojson: Geometry };
type Atlas = {
  ready: boolean; more: boolean; land: Holding[];
  monthly?: TerritoryMonth;
  board: (Member & { position: number })[];
};
type Decision = {
  id: string; user_id: string; activity_id: string; status: string;
  decision_note: string | null; created_at: string; area_m2: number | null;
};

// Clearly labelled illustration for a new map or an offline first visit.
function Example() {
  return (
    <View style={styles.demo}>
      <Svg width="100%" height={168} viewBox="0 0 360 168" preserveAspectRatio="xMidYMid slice">
        <Path d="M0 76L360 6M-10 140L380 61M60 -10L121 189M202 -10L267 188M280 -10L344 180M135 -10L166 85M28 9L236 -30M170 190L400 99"
          stroke="#544055" strokeWidth={7} fill="none" />
        <Path d="M-15 32Q22 67 28 118T62 190" fill="none" stroke="#244352" strokeWidth={23} />
        <Path d="M-5 30Q32 65 38 116T72 188" fill="none" stroke="#427189" strokeWidth={2} />
        <Path d="M84 60L211 35L233 90L102 117Z" fill="#329e7e" fillOpacity={0.55}
          stroke="#93ffd6" strokeLinejoin="round" strokeWidth={4} />
        <Path d="M104 176L77 108L84 60M84 60L38 22" fill="none" stroke="#f69fd8"
          strokeDasharray="5 7" strokeWidth={3.5} strokeLinecap="round" />
        <Circle cx={84} cy={60} r={17} fill="#93ffd6" fillOpacity={0.3} />
        <Circle cx={84} cy={60} r={7} fill="#10614d" stroke="#fff" strokeWidth={3} />
      </Svg>
      <Text style={styles.tag}>Example loop</Text>
    </View>
  );
}

function MapPage({ data, me, page, change }: {
  data: Atlas; me: string; page: number; change: (page: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const i = Math.min(index, data.land.length - 1);
  const item = data.land[i];
  if (!item) return (
    <>
      <Example />
      {page > 0 && <Button secondary onPress={() => change(0)}>Back to first area</Button>}
    </>
  );
  const land = [item, ...data.land.filter(l => l !== item)];
  function step(delta: number) {
    if (i + delta < 0) change(page - 1);
    else if (i + delta >= data.land.length) change(page + 1);
    else setIndex(i + delta);
  }
  return (
    <View style={{ gap: 9 }}>
      <View style={styles.line}>
        <Arrow back disabled={!page && !i} onPress={() => step(-1)} />
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={ui.label} numberOfLines={1}>
            {item.owner_id === me ? "Your land" : item.display_name} · {landSize(item.area_m2)}
          </Text>
          <Text style={ui.caption}>Area {page * 60 + i + 1} · tap land for its owner</Text>
        </View>
        <Arrow disabled={i === data.land.length - 1 && !data.more} onPress={() => step(1)} />
      </View>
      <ActivityMap key={item.id} height={334} layers={{ userId: me, land, board: data.land }} />
      <View style={ui.between}>
        <View style={styles.line}>
          <View style={[styles.dot, { backgroundColor: "#49d7ae" }]} /><Text style={ui.caption}>Yours</Text>
          <View style={[styles.dot, { backgroundColor: "#ed994d" }]} /><Text style={ui.caption}>Others</Text>
        </View>
        <Text style={ui.caption}>Approximate borders</Text>
      </View>
    </View>
  );
}

function Arrow({ back, disabled, onPress }: { back?: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={back ? "Previous area" : "Next area"}
      accessibilityState={{ disabled }} style={[styles.circle, disabled && ui.disabled]} disabled={disabled} onPress={onPress}>
      <Icon name={back ? "back" : "chevron"} />
    </Pressable>
  );
}

function ClaimHistory({ me, staff, reload }: { me: string; staff: boolean; reload: () => void }) {
  const action = useAction();
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState("");
  const [limit, setLimit] = useState(10);
  const q = useData("loop-history-" + limit, async () => checked(
    await db.from("territory_claims").select("id,user_id,activity_id,status,decision_note,created_at,area_m2")
      .order("created_at", { ascending: false }).limit(limit),
  ) as Decision[], ["territory_claims"]);
  return (
    <Card>
      <H>{staff ? "Claim review" : "Claim history"}</H>
      <Feedback state={q} />
      <Feedback state={action} />
      {!q.data?.length && !q.loading && <P>Claim decisions will appear here.</P>}
      {q.data?.map(c => (
        <View key={c.id} style={styles.entry}>
          <View style={ui.between}>
            <Text style={ui.label}>{c.user_id === me ? "You" : "Member"} · {c.status}</Text>
            {!!c.area_m2 && <Text style={ui.label}>{landSize(c.area_m2)}</Text>}
          </View>
          <Text style={ui.caption}>{date(c.created_at)} · {c.decision_note}</Text>
          {staff && c.status === "accepted" && c.user_id !== me && (
            selected !== c.id ? (
              <Button secondary onPress={() => { setSelected(c.id); setNote(""); }}>Review claim</Button>
            ) : (
              <>
                <Field label="Review explanation" value={note} onChange={setNote} multiline />
                <Button danger disabled={action.busy || note.trim().length < 3} onPress={() =>
                  Confirm("Reverse claim?", "All loops in this claim will be reversed and later captures replayed.", () =>
                    void action.run(async () => {
                      await rpc("pc_reverse_claim", { p_id: c.id, p_note: note });
                      setSelected("");
                      q.reload();
                      reload();
                    }, "Claim reversed."))}>
                  Reverse claim
                </Button>
              </>
            )
          )}
        </View>
      ))}
      {q.data?.length === limit && <Button secondary onPress={() => setLimit(limit + 10)}>Show older claims</Button>}
    </Card>
  );
}

export function Territory() {
  const { profile, role } = useAccountData().data!;
  const me = profile.id;
  const { activity, activities } = useRecorder();
  const { primary, tint, accent } = useTheme();
  const [focus, setFocus] = useState("");
  const [page, setPage] = useState(0);
  const [tab, setTab] = useState("Map");
  const latest = activities.filter(a => a.type !== "ride" && a.phase === "finished");
  const sync = latest.find(a => a.territory)?.territory;
  const q = useData("open-territory-" + focus + "-" + page + "-" + sync?.status,
    () => rpc<Atlas>("pc_open_territory", { p_focus: focus || null, p_offset: page * 60 }),
    ["notifications", "user_blocks"]);
  const data = q.data;
  const month = data?.monthly?.month_start;
  const previousMonth = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!month) return;
    // A member filter or offset from the previous map can hide new claims.
    if (previousMonth.current && previousMonth.current !== month) {
      setFocus("");
      setPage(0);
    }
    previousMonth.current = month;
  }, [month]);
  const mine = data?.board.find(b => b.owner_id === me);
  const target = data?.board.find(b => b.owner_id === focus);
  function show(id = "") {
    setTab("Map");
    setPage(0);
    setFocus(id);
  }
  return (
    <Frame title="Claim your ground">
      <View style={styles.stats}>
        <View style={{ flex: 1 }}>
          <Text style={ui.eyebrow}>LAND OWNED</Text>
          <Text style={ui.number} adjustsFontSizeToFit numberOfLines={1}>
            {data ? landSize(mine?.area_m2 ?? 0) : "—"}
          </Text>
        </View>
        <View style={{ gap: 4 }}>
          <Text style={ui.eyebrow}>{data?.monthly ? "MONTHLY RANK" : "WORLD RANK"}</Text>
          <Text style={ui.heading}>{mine ? "#" + mine.position : "—"}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh territory" onPress={q.reload} style={styles.circle}>
          <Icon name="refresh" color={accent} />
        </Pressable>
      </View>
      {data?.monthly && (
        <MonthlyTerritory month={data.monthly} area={mine?.area_m2 ?? 0} refresh={q.reload} />
      )}
      <View style={styles.tabs}>
        {["Map", "Rankings", "Claims"].map(label => (
          <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === label }}
            key={label} onPress={() => { setTab(label); if (label === "Map") q.reload(); }}
            style={[styles.tab, tab === label && { backgroundColor: tint }]}>
            <Text style={[ui.label, { color: tab === label ? primary : colors.muted }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {!!q.error && (
        <P note>{q.error.includes("pc_open_territory")
          ? "This server still needs the open map update. You can preview loops on this phone."
          : "Couldn’t refresh territory. Reconnect and tap refresh. Local loop detection still works."}</P>
      )}
      {tab === "Map" && <>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9 }}>
          {[{ id: "", name: "Everyone" }, { id: me, name: "My land" },
            ...(focus && focus !== me ? [{ id: focus, name: target?.display_name ?? "Member" }] : []),
          ].map(item => (
            <Pressable accessibilityRole="radio" accessibilityState={{ checked: focus === item.id }} key={item.id}
              onPress={() => show(item.id)} style={[styles.pill, focus === item.id && { borderColor: primary }]}>
              <Text style={ui.label}>{item.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {data ? <MapPage key={month + ":" + focus + page} data={data} me={me} page={page} change={setPage} />
          : q.loading ? <Skeleton kind="map" label="Loading territory map" /> : <Example />}
        {!data?.land.length && !q.loading && (
          <View style={{ gap: 8 }}>
            <H>{focus === me ? "No land owned yet" : month && !focus && !page
              ? "This month’s map is empty" : "Your trail draws the border"}</H>
            <P>Walk or run around a block, a park or any shape. Return to your trail and the enclosed area will light up.</P>
          </View>
        )}
        <Button onPress={() => router.push("/record")}>{activity ? "Return to recorder" : "Record a walk or run"}</Button>
        {data && !data.ready && (
          <P note>Preview loops anytime. To claim, finish the tutorial and three verified GPS activities across two days.</P>
        )}
        <Card>
          <H>How to capture</H>
          <P>Enclose at least 100 m². Cross your trail or come within 15 m of it. For small loops, leave a gap of at most one fifth of the perimeter.</P>
          <P>Stay on paths you can use. Pauses, gaps over 20 seconds and GPS accuracy worse than 15 m break the trail.</P>
          <P>Pick your loops when you finish. Verified claims take only the overlapping land. Your live position stays private.</P>
        </Card>
      </>}
      {tab === "Rankings" && (
        <Card>
          <H>{data?.monthly ? "This month’s rankings" : "World rankings"}</H>
          <Text style={ui.caption}>Current area owned · tap a member to explore their land</Text>
          {!data && q.loading && <Skeleton kind="chats" label="Loading rankings" />}
          {data?.board.length === 0 && <P>No rankings to show yet.</P>}
          {data?.board.map(b => (
            <Pressable key={b.owner_id} accessibilityRole="button" onPress={() => show(b.owner_id)}
              style={[styles.rank, b.owner_id === me && { backgroundColor: tint }]}>
              <Text style={[ui.label, { color: accent }]}>#{b.position}</Text>
              <Text style={[ui.label, { flex: 1 }]} numberOfLines={1}>{b.owner_id === me ? "You" : b.display_name}</Text>
              <Text style={ui.label}>{landSize(b.area_m2)}</Text>
              <Icon name="chevron" size={15} />
            </Pressable>
          ))}
        </Card>
      )}
      {tab === "Claims" && <>
        <Card>
          <H>Recent walks & runs</H>
          <P>Open a saved activity to review its loops or retry a claim.</P>
          {latest.slice(0, 5).map(a => (
            <Pressable key={a.id} accessibilityRole="button" style={styles.rank}
              onPress={() => router.push({ pathname: "/activity/[id]", params: { id: a.id } })}>
              <Icon name={a.type} color={accent} />
              <View style={{ flex: 1 }}>
                <Text style={ui.label} numberOfLines={1}>{activityTitle(a)}</Text>
                <Text style={ui.caption}>{date(new Date(a.startedAt).toISOString())} · {a.territory?.status ?? "Review loops"}</Text>
              </View>
              <Icon name="chevron" />
            </Pressable>
          ))}
          <Link href="/activities" style={ui.link}>All saved activities</Link>
        </Card>
        <ClaimHistory me={me} staff={role !== "athlete"} reload={q.reload} />
      </>}
    </Frame>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", gap: 8, alignItems: "center" },
  stats: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 4 },
  circle: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: colors.light },
  tabs: { flexDirection: "row", backgroundColor: colors.light, borderRadius: 16, padding: 4 },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 12, minHeight: 44 },
  pill: { paddingHorizontal: 15, justifyContent: "center", minHeight: 44, borderRadius: 23, borderWidth: 1, borderColor: colors.border },
  demo: { backgroundColor: "#2c2032", overflow: "hidden", borderRadius: 20, borderColor: colors.border, borderWidth: 1 },
  tag: { ...ui.caption, backgroundColor: colors.canvas, borderRadius: 9, padding: 6, position: "absolute", right: 10, bottom: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rank: { flexDirection: "row", alignItems: "center", gap: 11, padding: 9, minHeight: 50, borderRadius: 12 },
  entry: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 14, gap: 8 },
});
