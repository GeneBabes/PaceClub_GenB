import { useEffect, useState } from "react";
import { Animated, StyleSheet, View, type DimensionValue } from "react-native";
import { useReducedMotion } from "./Motion";
import { colors } from "./theme";

export type SkeletonKind = "detail" | "line" | "profile" | "record" | "activities" |
  "feed" | "chats" | "thread" | "clubs" | "map" | "media";

function Block({ width = "100%", height = 12, radius = 8 }: {
  width?: DimensionValue; height?: number; radius?: number;
}) {
  return <View style={{ width, height, borderRadius: radius, backgroundColor: colors.border }} />;
}

function Row({ size = 46, round = true, short = false }) {
  return (
    <View style={styles.row}>
      <Block width={size} height={size} radius={round ? size / 2 : 13} />
      <View style={styles.lines}>
        <Block width={short ? "42%" : "58%"} height={15} />
        <Block width={short ? "67%" : "86%"} height={10} />
      </View>
      <Block width={34} height={10} />
    </View>
  );
}

function Shape({ kind }: { kind: SkeletonKind }) {
  switch (kind) {
    case "line": return <Block width="64%" height={14} />;
    case "media": return <View style={styles.media} />;
    case "map": return <Block height={280} radius={16} />;
    case "profile": return <Row size={64} />;
    case "feed": return (
      <>
        <View style={[styles.row, { overflow: "hidden" }]}>
          {[0,1,2,3,4,5].map(i => <Block key={i} width={64} height={64} radius={32} />)}
        </View>
        <Row />
        <Block height={275} radius={18} />
        <Block width="83%" />
        <Block width="41%" />
      </>
    );
    case "chats": return <>{[0,1,2,3,4].map(i => <Row key={i} size={54} short={i % 2 === 1} />)}</>;
    case "thread": return (
      <>{[0,1,2,3].map(i => (
        <View key={i} style={{ alignItems: i % 2 ? "flex-end" : "flex-start" }}>
          <Block width={i % 2 ? "48%" : "67%"} height={i === 2 ? 62 : 40} radius={21} />
        </View>
      ))}</>
    );
    case "clubs": return (
      <>{[0,1].map(i => (
        <View key={i} style={styles.card}>
          <Row round={false} size={50} short={i === 1} />
          <Block width="91%" />
          <Block height={46} radius={14} />
        </View>
      ))}</>
    );
    case "activities": return (
      <>{[0,1,2].map(i => <View key={i} style={styles.card}><Row round={false} short={i === 1} /></View>)}</>
    );
    case "record": return (
      <View style={styles.card}>
        <Block width="56%" height={21} />
        <View style={styles.row}>
          {[0,1,2].map(i => <View key={i} style={{ flex: 1 }}><Block height={86} radius={15} /></View>)}
        </View>
        <Block width="67%" />
        <Block height={58} radius={18} />
        <Block width="90%" />
      </View>
    );
    default: return <><Block width="52%" height={16} /><Block width="91%" /><Block width="74%" /></>;
  }
}

export function Skeleton({ kind = "detail", label = "Loading content" }: { kind?: SkeletonKind; label?: string }) {
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      return;
    }
    const pulse = Animated.loop(Animated.sequence([0.5, 1].map(toValue => Animated.timing(opacity, {
      toValue, duration: 800, useNativeDriver: true, isInteraction: false,
    }))));
    pulse.start();
    return () => pulse.stop();
  }, [opacity, reduced]);
  return (
    <Animated.View accessible accessibilityRole="progressbar" accessibilityState={{ busy: true }}
      accessibilityLabel={label} pointerEvents="none"
      style={[kind === "media" ? StyleSheet.absoluteFill : styles.stack, { opacity }]}>
      <Shape kind={kind} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16, width: "100%" },
  row: { flexDirection: "row", gap: 12, alignItems: "center" },
  lines: { flex: 1, gap: 9 },
  card: { borderRadius: 19, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.glass, padding: 16, gap: 16 },
  media: { flex: 1, backgroundColor: colors.surface },
});
