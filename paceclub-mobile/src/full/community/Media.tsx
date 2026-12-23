import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated, AppState, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { Icon } from "../../components/Icon";
import { colors } from "../../components/theme";
import { km } from "../data";
import type { Post } from "../types";
import { Photo, ui } from "../ui";
import { captionParts, type Clip } from "./logic";
import { Tool } from "./shared";

export const palettes = {
  walk: ["#46223e", "#ef907d", "#ffe4ad", "#953f63", "#542241"],
  run: ["#291443", "#ad617c", "#ffbf89", "#754278", "#36234b"],
  ride: ["#0d2740", "#639aa6", "#ffedaa", "#316178", "#152941"],
};

function Landscape({ post }: { post: Post }) {
  const [top, horizon, sun, far, near] = palettes[post.activity_type];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 400 420" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="skyline" x1="0%" x2="0%" y1="0%" y2="100%">
            <Stop offset="0" stopColor={top} /><Stop offset=".72" stopColor={horizon} />
          </LinearGradient>
        </Defs>
        <Rect width="400" height="420" fill="url(#skyline)" />
        {[110, 90, 70].map(r => <Circle key={r} cx="275" cy="210" r={r} stroke={sun} opacity=".26" fill="none" />)}
        <Circle cx="275" cy="210" r="52" fill={sun} />
        <Path d="M0 195L72 143 148 230 186 201 242 259 327 189 400 215V420H0Z" fill={far} />
        <Path d="M0 233Q70 195 141 269T300 252L400 191V420H0Z" fill={near} />
        <Path d="M0 351Q98 242 207 303T400 275V420H0Z" fill={top} />
        <Path d="M194 274C343 307 57 305 226 375L254 420H129C-11 299 342 312 194 274Z" fill={horizon} opacity=".65" />
        <Path d="M43 75h69m-41 10h85m104 77h86m-35-8h65" stroke={sun} strokeWidth="2" opacity=".45" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

function Player({ clip, close }: { clip: Clip; close: () => void }) {
  const player = useVideoPlayer(clip.url, video => {
    video.loop = true;
    video.play();
  });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  useEffect(() => {
    const sub = AppState.addEventListener("change", state => {
      if (state !== "active") player.pause();
    });
    return () => sub.remove();
  }, [player]);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: "#09050a", justifyContent: "center" }]}>
      {status === "error" ? (
        <Text style={[ui.text, { textAlign: "center" }]}>Couldn’t play this video. Check the link or connection.</Text>
      ) : (
        <VideoView player={player} style={styles.video} contentFit="contain" surfaceType="textureView" nativeControls />
      )}
      {status === "loading" && <ActivityIndicator color={colors.ink} style={StyleSheet.absoluteFill} pointerEvents="none" />}
      <View style={styles.stop}><Tool icon="close" label="Close video" onPress={close} /></View>
    </View>
  );
}

export function Media({ post, full, open, like, playing, play, stop }: {
  post: Post; full?: boolean; open?: () => void; like: () => void;
  playing?: boolean; play: () => void; stop?: () => void;
}) {
  const { clip } = captionParts(post.caption);
  const [scale] = useState(() => new Animated.Value(0));
  const tapped = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function tap() {
    const now = Date.now();
    clearTimeout(timer.current);
    if (now - tapped.current < 310) {
      tapped.current = 0;
      if (!post.liked) like();
      scale.setValue(0);
      Animated.sequence([
        Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 22, bounciness: 11 }),
        Animated.delay(180),
        Animated.timing(scale, { toValue: 0, duration: 160, useNativeDriver: true }),
      ]).start();
    } else {
      tapped.current = now;
      if (open) timer.current = setTimeout(open, 310);
    }
  }
  function watch(clip: Clip) {
    if (clip.native) return play();
    void Linking.openURL(clip.url).catch(() => Alert.alert("Unable to open " + clip.source, "Check your connection and try again."));
  }
  return (
    <View style={full ? StyleSheet.absoluteFill : [styles.media, { aspectRatio: post.photo_path ? 1 : 1.48 }]}>
      {playing && clip?.native && stop ? <Player key={clip.url} clip={clip} close={stop} /> : <>
        {post.photo_path ? <Photo path={post.photo_path} cover /> : <Landscape post={post} />}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="contrast" x1="0%" x2="0%" y1="0%" y2="100%">
                <Stop offset="0" stopColor="#120715" stopOpacity={full ? .65 : .25} />
                <Stop offset=".32" stopColor="#120715" stopOpacity="0" />
                <Stop offset=".58" stopColor="#120715" stopOpacity={full ? .16 : 0} />
                <Stop offset="1" stopColor="#120715" stopOpacity={full ? .98 : .72} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#contrast)" />
          </Svg>
        </View>
        <Pressable style={styles.touch} accessibilityRole="button"
          accessibilityLabel={full ? "Give kudos" : "Open full screen"}
          accessibilityHint="Double tap the picture for kudos"
          onAccessibilityTap={full ? like : open} onPress={tap}>
          <Animated.View style={{ transform: [{ scale }] }}>
            <Icon name="heart" size={87} color="#fff2fb" filled />
          </Animated.View>
        </Pressable>
        {!full && <>
          <View style={styles.expand}><Tool icon="expand" label="Open full screen" onPress={open!} size={19} /></View>
          <Pressable accessibilityRole="button" onPress={open} style={styles.stamp}>
            <View style={styles.sport}>
              <Icon name={post.activity_type} size={17} />
              <Text style={[ui.eyebrow, { color: colors.ink }]}>{post.activity_type.toUpperCase()}</Text>
            </View>
            <Text style={styles.distance} numberOfLines={1} adjustsFontSizeToFit>{km(post.distance_m)}</Text>
          </Pressable>
        </>}
        {clip && <Pressable accessibilityRole="button" onPress={() => watch(clip)} style={styles.clip}>
          <Icon name={clip.native ? "play" : "arrow"} size={18} filled={clip.native} />
          <Text style={ui.label}>{clip.native ? "Play video" : "Open " + clip.source}</Text>
        </Pressable>}
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  media: { backgroundColor: colors.surface, overflow: "hidden", width: "100%" },
  touch: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  stamp: { position: "absolute", left: 17, bottom: 14, maxWidth: "82%", gap: 2 },
  sport: { flexDirection: "row", alignItems: "center", gap: 7 },
  distance: { fontSize: 36, fontWeight: "800", letterSpacing: -1.4, color: colors.ink },
  expand: { position: "absolute", top: 12, right: 12, backgroundColor: "#140b1dbb", borderRadius: 24 },
  clip: { position: "absolute", top: "39%", alignSelf: "center", paddingHorizontal: 17, minHeight: 46,
    flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#120912de", borderRadius: 26 },
  video: { width: "100%", height: "82%" },
  stop: { position: "absolute", bottom: 10, alignSelf: "center" },
});
