import { memo, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Image, Linking, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, G, Path, Text as Label } from "react-native-svg";
import { colors, useTheme } from "./theme";
import { Icon } from "./Icon";
import { routeGeometry } from "../activity/route";
import { homeCamera, mapGesture } from "../activity/map-gesture";
import { MapScroll } from "./MapScroll";
import type { Point } from "../activity/model";
import { landSize, type TrailLoop } from "../activity/loops";
import type { Territory, Zone } from "../full/types";

export type ZoneLayers = {
  zone?: Zone;
  land: Pick<Territory, "id" | "owner_id" | "boundary_geojson" | "area_m2">[];
  board: { owner_id: string; display_name: string }[];
  userId: string;
};
const empty: Point[] = [];
const headers = { "User-Agent": "PaceClub/1.0 (com.paceclub.student)" };

export const ActivityMap = memo(function ActivityMap({ points = empty, layers, loops, partial, live, summary, height = 280 }: {
  loops?: (TrailLoop & { number?: number })[];
  points?: Point[]; layers?: ZoneLayers; partial?: boolean; live?: boolean; summary?: boolean; height?: number;
}) {
  const { accent } = useTheme();
  const [width, setWidth] = useState(320);
  const [camera, setCamera] = useState(homeCamera);
  const [failed, setFailed] = useState(false);
  const [label, setLabel] = useState("");
  const [focus, setFocus] = useState<Point | "follow" | undefined>(live ? "follow" : undefined);
  const centre = focus === "follow" ? points[points.length - 1] : focus;
  const map = useMemo(() => routeGeometry(points, width, height, [
    ...(layers?.zone ? [layers.zone.boundary_geojson] : []),
    ...(layers?.land.map(l => l.boundary_geojson) ?? []),
    ...(loops?.map(l => l.shape) ?? []),
  ], { ...camera, focus: centre }), [points, width, height, layers, loops, camera, centre]);
  const offset = layers?.zone ? 1 : 0;
  const setMapActive = useContext(MapScroll);
  const gesture = useRef<ReturnType<typeof mapGesture> | null>(null);
  const frame = useRef<number | null>(null);
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    if (gesture.current) setMapActive(false);
  }, [setMapActive]);
  function start(event: GestureResponderEvent) {
    const { touches } = event.nativeEvent;
    if (!touches.length) return;
    gesture.current = mapGesture(camera, map.fit, width, height, touches);
    setMapActive(true);
  }
  function move(event: GestureResponderEvent) {
    const session = gesture.current;
    if (!session) return;
    session.move(event.nativeEvent.touches);
    if (session.isTap() || frame.current !== null) return;
    if (focus === "follow") setFocus(centre);
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      setCamera(session.camera());
    });
  }
  function finish(event?: GestureResponderEvent) {
    const session = gesture.current;
    gesture.current = null;
    setMapActive(false);
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    if (!session) return;
    setCamera(session.camera());
    if (session.isTap() && event && layers) {
      const { locationX, locationY } = event.nativeEvent;
      const area = layers.land[map.areaAt(locationX, locationY) - offset];
      const owner = area?.owner_id === layers.userId ? "Your land" :
        layers.board.find(b => b.owner_id === area?.owner_id)?.display_name ?? "Captured area";
      setLabel(area ? owner + " · " + landSize(area.area_m2) : "");
    }
  }
  function reset() {
    setFocus(undefined);
    setCamera(homeCamera);
    setLabel("");
  }
  const end = partial ? "last displayed point" : "finish";
  const latest = map.last ?? map.first;
  const controls = (
    <View style={styles.floating} pointerEvents="box-none">
      {(camera !== homeCamera || !!focus) && (
        <Pressable accessibilityRole="button" onPress={reset}
          style={({ pressed }) => [styles.control, pressed && { backgroundColor: colors.surface }]}>
          <Icon name="expand" size={16} />
          <Text style={styles.controlText}>{layers ? "Center land" : "Full route"}</Text>
        </Pressable>
      )}
      {live && (
        <Pressable accessibilityRole="button" accessibilityLabel="Follow latest GPS point"
          accessibilityState={{ selected: focus === "follow" }}
          onPress={() => { setCamera(homeCamera); setFocus("follow"); }}
          style={[styles.control, focus === "follow" && { backgroundColor: accent }]}>
          <Icon name="locate" color={focus === "follow" ? colors.dark : colors.ink} />
        </Pressable>
      )}
    </View>
  );
  const attribution = (
    <Text accessibilityRole="link" style={styles.credit}
      onPress={() => void Linking.openURL("https://www.openstreetmap.org/copyright")}>
      © OpenStreetMap contributors
    </Text>
  );
  return (
    <View style={{ gap: 6 }}>
      {!points.length && !layers && <Text style={styles.caption}>No GPS samples available.</Text>}
      {(!!points.length || !!layers) && <>
        <View style={{ height, overflow: "hidden", borderRadius: 14, backgroundColor: "#edf2ea" }}
          onLayout={e => setWidth(Math.max(64, Math.round(e.nativeEvent.layout.width)))}>
          {map.tiles.map(t => (
            <Image key={t.key} source={{ uri: t.uri, headers }}
              onError={() => setFailed(true)} accessible={false}
              style={{ position: "absolute", left: t.left, top: t.top, width: map.tileSize, height: map.tileSize }} />
          ))}
          <Svg width={width} height={height} accessibilityLabel={layers?.zone?.name ?? (layers ? "Territory map" : "Recorded GPS route")}>
            {layers?.zone && <Path d={map.outlines[0]} fill="none" stroke="#316942" strokeWidth={3} />}
            {layers?.land.map((area,i) => {
              const mine = area.owner_id === layers.userId;
              const color = mine ? "#08765b" : "#b45d08";
              return <Path key={area.id} d={map.outlines[i+offset]} stroke={color} strokeWidth={2.5}
                fill={color} fillOpacity={0.32} fillRule="evenodd" />;
            })}
            {loops?.map((l,i) => (
              <Path key={l.range.join("-")} d={map.outlines[i+offset+(layers?.land.length ?? 0)]}
                fill="#20b996" fillOpacity={0.38} stroke="#006f56" strokeWidth={2}
                strokeDasharray="6 4" fillRule="evenodd" pointerEvents="none" />
            ))}
            {!!loops && <Path d={map.paths.join(" ")} fill="none" stroke="#ffffff" strokeOpacity={0.85}
              strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />}
            <Path d={map.paths.join(" ")} fill="none" stroke={live || summary ? "#8e2274" : "#1856c4"} strokeWidth={5}
              strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />
            {summary && loops?.map((loop, i) => {
              const label = map.labels[i + offset + (layers?.land.length ?? 0)];
              return label && loop.number && (
                <G key={"label-" + loop.number} pointerEvents="none">
                  <Circle cx={label.x} cy={label.y} r={13} fill="#075441" stroke="white" strokeWidth={2} />
                  <Label x={label.x} y={label.y+4} fontSize={12} fontWeight="bold" textAnchor="middle" fill="white">
                    {String(loop.number)}
                  </Label>
                </G>
              );
            })}
            {map.first && <Circle cx={map.first.x} cy={map.first.y} r={9} fill="#187340" stroke="white" strokeWidth={2} />}
            {live && latest ? <>
              <Circle cx={latest.x} cy={latest.y} r={18} fill="#8e2274" fillOpacity={0.2} />
              <Circle cx={latest.x} cy={latest.y} r={8} fill="#8e2274" stroke="white" strokeWidth={3} />
            </> : map.last && <Circle cx={map.last.x} cy={map.last.y} r={6} fill="#c03827" stroke="white" strokeWidth={2} />}
          </Svg>
          <View style={StyleSheet.absoluteFill} accessible accessibilityRole="adjustable"
            accessibilityLabel={layers ? "Territory map" : "Route map"}
            accessibilityHint="Pinch to zoom and drag to move"
            accessibilityActions={[{ name: "increment" }, { name: "decrement" }, { name: "reset", label: "Recenter" }]}
            onAccessibilityAction={({ nativeEvent: { actionName } }) => {
              if (actionName === "reset") return reset();
              const zoom = Math.min(19, Math.max(0, map.zoom + (actionName === "increment" ? 1 : -1)));
              const scale = 2 ** (zoom - map.zoom);
              setCamera({ zoom: zoom - map.fit, x: camera.x * scale, y: camera.y * scale });
            }}
            onStartShouldSetResponder={() => true}
            onResponderGrant={start} onResponderStart={move} onResponderMove={move} onResponderEnd={move}
            onResponderTerminationRequest={() => false}
            onResponderRelease={finish} onResponderTerminate={() => finish()} />
          {controls}{attribution}
        </View>
        {!!label && <Text style={styles.caption} accessibilityLiveRegion="polite">{label}</Text>}
        {!live && !summary && !!points.length && <Text style={styles.caption}>Blue route · Green start{map.last ? " · Red " + end : ""}. Gaps show pauses or missing GPS samples.</Text>}
        {partial && <Text style={styles.caption}>Showing the first 25,000 samples.</Text>}
        {failed && <Text style={styles.caption}>Some street tiles could not load.</Text>}
      </>}
    </View>
  );
});

const styles = StyleSheet.create({
  floating: { position: "absolute", top: 9, right: 9, flexDirection: "row", gap: 6 },
  controlText: { fontSize: 12, color: colors.ink, fontWeight: "700" },
  credit: {
    fontSize: 11, textDecorationLine: "underline",
    position: "absolute", bottom: 0, right: 0, backgroundColor: "#fffffff2",
    color: colors.dark, paddingVertical: 4, paddingHorizontal: 7, borderTopLeftRadius: 8,
  },
  control: {
    paddingHorizontal: 10, minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center",
    flexDirection: "row", gap: 6, backgroundColor: "#20101fee", borderRadius: 12, borderWidth: 1, borderColor: colors.border,
  },
  caption: { color: colors.muted, fontSize: 13, lineHeight: 20 },
});
