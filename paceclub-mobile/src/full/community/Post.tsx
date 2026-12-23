import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "../../components/Icon";
import { colors, useTheme } from "../../components/theme";
import { duration } from "../../activity/model";
import { rate } from "../../activity/metrics";
import { km } from "../data";
import type { Post } from "../types";
import { Photo, ui } from "../ui";
import { captionParts, timeLabel } from "./logic";
import { Media } from "./Media";
import { s, Tool } from "./shared";

export type PostActions = {
  open: (id: string, play?: boolean) => void;
  kudos: (post: Post) => void;
  panel: (type: "comments" | "options", id: string) => void;
};

function Author({ post: p, more, full }: { post: Post; more?: () => void; full: boolean }) {
  const visibility = p.visibility === "members" ? "Members" : p.visibility === "club" ? "Club" : "Only me";
  return (
    <View style={[s.bar, !full && styles.byline]}>
      <Photo avatar colorful bucket="avatars" path={p.avatar_path} size={42} name={p.display_name} />
      <View style={s.flex}>
        <Text numberOfLines={1} style={s.name}>{p.display_name}</Text>
        <Text style={[ui.caption, full && { color: colors.ink }]}>
          {timeLabel(p.created_at)} · {visibility} · {p.source === "gps" ? "GPS" : "Import"}
        </Text>
      </View>
      {more && <Tool label="Post options" icon="more" onPress={more} />}
    </View>
  );
}

function Reactions({ post, actions, full }: { post: Post; actions: PostActions; full: boolean }) {
  return (
    <View style={full ? styles.rail : s.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel={post.liked ? "Remove kudos" : "Give kudos"}
        accessibilityState={{ selected: post.liked }} onPress={() => actions.kudos(post)}
        style={full ? styles.railAction : styles.action}>
        <Icon name="heart" filled={post.liked} color={post.liked ? "#ff85b3" : colors.ink} size={full ? 30 : 24} />
        <Text style={ui.label}>{post.kudos}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Read and write comments"
        onPress={() => actions.panel("comments", post.id)} style={full ? styles.railAction : styles.action}>
        <Icon name="chat" size={full ? 29 : 23} />
        <Text style={ui.label}>{post.comments}</Text>
      </Pressable>
      {full && <Tool label="Post options" icon="more" onPress={() => actions.panel("options", post.id)} />}
    </View>
  );
}

function Caption({ post, full }: { post: Post; full: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const { text } = captionParts(post.caption);
  if (!text) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}>
      <Text style={[ui.text, { color: colors.ink }]} numberOfLines={expanded ? full ? 6 : undefined : 2}>
        {text}
      </Text>
      {(text.length > 80 || text.includes("\n")) && (
        <Text style={ui.caption}>{expanded ? "Less" : "More"}</Text>
      )}
    </Pressable>
  );
}

export function FeedCard({ post: p, actions }: { post: Post; actions: PostActions }) {
  const { accent } = useTheme();
  return (
    <View style={styles.card}>
      <Author post={p} full={false} more={() => actions.panel("options", p.id)} />
      <Media post={p} open={() => actions.open(p.id)} play={() => actions.open(p.id, true)}
        like={() => actions.kudos(p)} />
      <View style={styles.body}>
        <View style={ui.between}>
          <Reactions post={p} actions={actions} full={false} />
          <Text style={ui.caption}>
            {duration(p.moving_seconds)} · {rate(p.activity_type, p.distance_m, p.moving_seconds)}
            {p.activity_type === "ride" ? " km/h" : " min/km"}
          </Text>
        </View>
        <Caption post={p} full={false} />
        <Pressable accessibilityRole="button" hitSlop={6} onPress={() => actions.panel("comments", p.id)}>
          <Text style={[ui.caption, { color: accent, paddingVertical: 6 }]}>
            {p.comments ? `View ${p.comments} ${p.comments === 1 ? "comment" : "comments"}` : "Add a comment…"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export function Moment({ post: p, actions, height, playing, stop }: {
  post: Post; actions: PostActions; height: number; playing: boolean; stop: () => void;
}) {
  return (
    <View style={{ height, backgroundColor: colors.canvas }}>
      <Media post={p} full play={() => actions.open(p.id, true)} playing={playing}
        stop={stop} like={() => actions.kudos(p)} />
      {!playing && <>
        <View style={styles.info}>
          <Author post={p} full />
          <Text style={[ui.eyebrow, { color: colors.ink }]}>{p.activity_type.toUpperCase()} · {duration(p.moving_seconds)}</Text>
          <Text style={styles.distance} numberOfLines={1} adjustsFontSizeToFit>{km(p.distance_m)}</Text>
          <Caption post={p} full />
        </View>
        <Reactions post={p} actions={actions} full />
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, backgroundColor: colors.glass, borderColor: colors.border,
    borderWidth: 1, overflow: "hidden", marginHorizontal: 12, marginBottom: 18 },
  byline: { paddingHorizontal: 13, paddingVertical: 11 },
  body: { paddingHorizontal: 15, paddingTop: 4, paddingBottom: 10, gap: 4 },
  action: { flexDirection: "row", gap: 7, minHeight: 44, alignItems: "center" },
  info: { position: "absolute", bottom: 32, left: 21, right: 84, gap: 7 },
  rail: { position: "absolute", bottom: 32, right: 12, gap: 21, alignItems: "center" },
  railAction: { minWidth: 48, alignItems: "center", gap: 6 },
  distance: { color: colors.ink, fontSize: 42, fontWeight: "800", letterSpacing: -1.8 },
});
