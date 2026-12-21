import { useMemo, useState } from "react";
import { Animated, Image, Linking, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { colors, useTheme } from "./theme";
import { routeGeometry } from "../activity/route";
import type { Point } from "../activity/model";
import type { Territory, Zone } from "../full/types";

export type ZoneLayers = {
  zone: Zone;
  land: Territory[];
  board: { owner_id: string; display_name: string }[];
  userId: string;
};
const initial = { zoom: 0, x: 0, y: 0 };
const empty: Point[] = [];
const headers = { "User-Agent": "PaceClub/1.0 (com.paceclub.student)" };

export function ActivityMap({ points = empty, layers, partial, live }: {
  points?: Point[]; layers?: ZoneLayers; partial?: boolean; live?: boolean;
}) {
  const { accent } = useTheme();
  const [width, setWidth] = useState(320);
  const [camera, setCamera] = useState(initial);
  const [failed, setFailed] = useState(false);
  const [label, setLabel] = useState("");
  const height = 280;
  const map = useMemo(() => routeGeometry(points, width, height, layers
    ? [layers.zone.boundary_geojson, ...layers.land.map(l => l.boundary_geojson)] : [], camera),
    [points, width, layers, camera]);
  const drag = useMemo(() => new Animated.ValueXY(), []);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => Math.hypot(g.dx, g.dy) > 8,
    onPanResponderMove: (_, g) => drag.setValue({ x: g.dx, y: g.dy }),
    onPanResponderTerminate: () => drag.setValue(initial),
    onPanResponderRelease: (_, g) => {
      drag.setValue(initial);
      setCamera(c => ({ ...c, x: c.x + g.dx, y: c.y + g.dy }));
    },
  }), [drag]);
  function zoom(delta: number) {
    const level = map.zoom + delta;
    if (level < 0 || level > 19) return;
    setCamera({ zoom: level - map.fit, x: camera.x * 2 ** delta, y: camera.y * 2 ** delta });
  }
  const end = partial ? "last displayed point" : live ? "latest point" : "finish";
  return (
    <View style={{ gap: 6 }}>
      {!points.length && !layers && <Text style={styles.caption}>{live ? "Waiting for a GPS fix." : "No GPS samples available."}</Text>}
      {(!!points.length || !!layers) && <>
        <View style={{ height, overflow: "hidden", borderRadius: 14, backgroundColor: "#edf2ea" }}
          onLayout={e => setWidth(Math.max(64, Math.round(e.nativeEvent.layout.width)))}
          {...pan.panHandlers}>
          <Animated.View style={{ transform: drag.getTranslateTransform() }}>
          {map.tiles.map(t => (
            <Image key={t.key} source={{ uri: t.uri, headers }}
              onError={() => setFailed(true)} accessible={false}
              style={{ position: "absolute", left: t.left, top: t.top, width: 256, height: 256 }} />
          ))}
          <Svg width={width} height={height} accessibilityLabel={layers?.zone.name ?? "Recorded GPS route"}>
            {layers && <Path d={map.outlines[0]} fill="none" stroke="#316942" strokeWidth={3} />}
            {layers?.land.map((area,i) => {
              const mine = area.owner_id === layers.userId;
              const color = mine ? "#28703c" : "#bd681d";
              return <Path key={area.id} d={map.outlines[i+1]} stroke={color} strokeWidth={2}
                fill={color} fillOpacity={0.23} fillRule="evenodd"
                onPress={() => setLabel(mine ? "Your area" :
                  layers.board.find(b => b.owner_id === area.owner_id)?.display_name ?? "Captured area")} />;
            })}
            <Path d={map.paths.join(" ")} fill="none" stroke="#1856c4" strokeWidth={5}
              strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />
            {map.first && <Circle cx={map.first.x} cy={map.first.y} r={9} fill="#187340" stroke="white" strokeWidth={2} />}
            {map.last && <Circle cx={map.last.x} cy={map.last.y} r={6} fill="#c03827" stroke="white" strokeWidth={2} />}
          </Svg>
          </Animated.View>
        </View>
        <View style={styles.toolbar}>
          {["−", "+", "Fit"].map((title,i) => (
            <Pressable key={title} accessibilityRole="button" accessibilityLabel={["Zoom out","Zoom in","Fit map"][i]}
              onPress={() => i === 2 ? setCamera(initial) : zoom(i ? 1 : -1)}
              style={({ pressed }) => [styles.control, pressed && { backgroundColor: colors.surface }]}>
              <Text style={{ fontWeight: "700", color: colors.ink }}>{title}</Text>
            </Pressable>
          ))}
          <Text accessibilityRole="link" style={{ fontSize: 12, color: accent, textDecorationLine: "underline", paddingVertical: 10 }}
            onPress={() => void Linking.openURL("https://www.openstreetmap.org/copyright")}>
            © OpenStreetMap contributors
          </Text>
        </View>
        {!!label && <Text style={styles.caption} accessibilityLiveRegion="polite">{label}</Text>}
        {!!points.length && <Text style={styles.caption}>Blue route · Green start{map.last ? " · Red " + end : ""}. Gaps show pauses or missing GPS samples.</Text>}
        {partial && <Text style={styles.caption}>Showing the first 25,000 samples.</Text>}
        {failed && <Text style={styles.caption}>Some street tiles could not load.</Text>}
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  control: {
    padding: 11, minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.light, borderRadius: 12, borderWidth: 1, borderColor: colors.border,
  },
  caption: { color: colors.muted, fontSize: 13, lineHeight: 20 },
});
