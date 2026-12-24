import { useRef, useState } from "react";
import {
  Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Text, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useRecorder } from "../providers/RecorderProvider";
import { Icon } from "../components/Icon";
import { colors, useTheme } from "../components/theme";
import { ActivityPost } from "./ActivityPost";
import { useAccountData } from "./Context";
import { checked, db, date, errorText, km, rpc, useData } from "./data";
import type { Post, RemoteActivity } from "./types";
import { Button, Photo, ui } from "./ui";
import { Comments } from "./community/Comments";
import { captionParts, momentOrder } from "./community/logic";
import { palettes } from "./community/Media";
import { FeedCard, Moment, type PostActions } from "./community/Post";
import { LoadState, Report, s, Tool, usePullRefresh, useWindowed } from "./community/shared";
import { communityParams } from "./community/tabs";

type Panel = { type: "publish" } | { type: "comments" | "options"; id: string };

function Publish({ me, complete, edit }: { me: string; complete: () => void; edit?: Post }) {
  const [selected, setSelected] = useState(edit?.activity_id ?? "");
  const { activities } = useRecorder();
  const { accent } = useTheme();
  const q = useData("publish-" + (edit?.id ?? "new"), async () => checked(
    await db.from("activities").select("id,activity_type,started_at,distance_m")
      .eq("user_id", me).eq("status", "verified").neq("source", "simulation")
      .order("started_at", { ascending: false }).limit(100),
  ) as Pick<RemoteActivity, "id" | "activity_type" | "started_at" | "distance_m">[]);
  const activity = q.data?.find(a => a.id === selected);
  if (selected && (edit || activity)) return (
    <>
      <View style={ui.between}>
        <Text style={ui.label}>{(activity ?? edit)!.activity_type.toUpperCase()} · {km((activity ?? edit)!.distance_m)}</Text>
        {!edit && <Button secondary onPress={() => setSelected("")}>Change</Button>}
      </View>
      <ActivityPost key={selected} activityId={selected} userId={me}
        local={activities.find(a => a.id === selected)} onPublished={complete} />
    </>
  );
  return (
    <>
      <Text style={ui.text}>Choose a verified activity. Your route stays private.</Text>
      <LoadState state={q} kind="activities" />
      {q.data?.length === 0 && <Text style={ui.note}>Submit a recording for verification to create your first post.</Text>}
      {q.data?.map(a => (
        <Pressable accessibilityRole="button" key={a.id} onPress={() => setSelected(a.id)} style={[s.bar, styles.choice]}>
          <Icon name={a.activity_type} color={accent} />
          <View style={s.flex}>
            <Text style={ui.label}>{a.activity_type.toUpperCase()} · {km(a.distance_m)}</Text>
            <Text style={ui.caption}>{date(a.started_at)}</Text>
          </View>
          <Icon name="chevron" size={16} />
        </Pressable>
      ))}
    </>
  );
}

function Highlights({ posts, actions, publish }: { posts: Post[]; actions: PostActions; publish: () => void }) {
  const { primary, accent, tint } = useTheme();
  const unique = new Map<string, Post>();
  for (const p of posts) {
    if (!unique.has(p.author_id)) unique.set(p.author_id, p);
    if (unique.size >= 15) break;
  }
  return (
    <View style={{ gap: 10, paddingVertical: 13 }}>
      <View style={[ui.between, { paddingHorizontal: 18 }]}>
        <Text style={[ui.title, { fontSize: 29 }]}>Moments</Text>
        {!!posts.length && (
          <Pressable accessibilityRole="button" style={[s.bar, { minHeight: 44 }]} onPress={() => actions.open(posts[0].id)}>
            <Icon name="film" size={18} color={accent} /><Text style={[ui.label, { color: accent }]}>Watch all</Text>
          </Pressable>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.highlights}>
        <Pressable accessibilityRole="button" accessibilityLabel="Share a verified activity" style={styles.moment} onPress={publish}>
          <View style={[styles.ring, { borderColor: primary, backgroundColor: tint }]}>
            <Icon name="plus" size={30} color={primary} />
          </View>
          <Text style={ui.caption}>Create</Text>
        </Pressable>
        {[...unique.values()].map(p => (
          <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={"View " + p.display_name + "’s moment"}
            style={styles.moment} onPress={() => actions.open(p.id)}>
            <View style={[styles.ring, { borderColor: palettes[p.activity_type][2] }]}>
              <Photo avatar colorful path={p.photo_path ?? p.avatar_path} bucket={p.photo_path ? "activity-photos" : "avatars"}
                name={p.display_name} size={56} />
              <View style={styles.marker}>
                <Icon name={captionParts(p.caption).clip ? "play" : p.activity_type} size={14} color={accent} />
              </View>
            </View>
            <Text numberOfLines={1} style={ui.caption}>{p.display_name.split(" ")[0]}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export function Community() {
  const me = useAccountData().data!.profile.id;
  const { accent } = useTheme();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [viewing, setViewing] = useState("");
  const [order, setOrder] = useState<string[]>([]);
  const [playing, setPlaying] = useState("");
  const [height, setHeight] = useState(0);
  const [notice, setNotice] = useState("");
  const pending = useRef(new Set<string>());
  const list = useRef<FlatList<Post>>(null);
  const q = useWindowed("community-feed", 20, ["activity_posts", "post_kudos", "post_comments"],
    offset => rpc<Post[]>("pc_feed", { p_offset: offset }), 10000, 20);
  const posts = q.data?.rows ?? [];
  const pull = usePullRefresh(q.loading, q.reload);
  const moments = viewing ? momentOrder(posts, order) : [];
  const index = moments.findIndex(p => p.id === viewing);
  const selected = panel && panel.type !== "publish" ? posts.find(p => p.id === panel.id) : undefined;
  const visible = index >= 0 || panel?.type === "publish" || !!selected;
  const title = panel?.type === "publish" ? "New post" : panel?.type === "comments"
    ? "Comments" : selected?.author_id === me ? "Edit post" : "Post options";
  function close() {
    if (panel) setPanel(null);
    else if (playing) setPlaying("");
    else setViewing("");
  }
  function complete() {
    setPanel(null);
    setPlaying("");
    setViewing("");
    setNotice("Post saved");
    list.current?.scrollToOffset({ offset: 0 });
    q.reload();
  }
  async function kudos(p: Post) {
    if (pending.current.has(p.id)) return;
    pending.current.add(p.id);
    try {
      checked(p.liked
        ? await db.from("post_kudos").delete().eq("post_id", p.id).eq("user_id", me)
        : await db.from("post_kudos").insert({ post_id: p.id, user_id: me }));
      q.reload();
    } catch (error) {
      Alert.alert("Couldn’t update kudos", errorText(error));
    } finally {
      pending.current.delete(p.id);
    }
  }
  const actions: PostActions = {
    open(id, play = false) {
      setOrder((index >= 0 ? moments : posts).map(p => p.id));
      setViewing(id);
      setPlaying(play ? id : "");
    },
    kudos: p => void kudos(p),
    panel: (type, id) => { setPlaying(""); setPanel({ type, id }); },
  };
  function publish() {
    setNotice("");
    setPanel({ type: "publish" });
  }
  function message(member: string) {
    setPanel(null);
    setViewing("");
    router.setParams(communityParams("chat", { member }));
  }
  return (
    <View style={s.flex}>
      <FlatList ref={list} data={posts} keyExtractor={p => p.id}
        initialNumToRender={3} maxToRenderPerBatch={3} windowSize={5} showsVerticalScrollIndicator={false}
        {...pull}
        ListHeaderComponent={<>
          {(q.data || q.error) && <Highlights posts={posts} actions={actions} publish={publish} />}
          {!!notice && <Pressable accessibilityRole="button" onPress={() => setNotice("")} style={[s.bar, s.inset]}>
            <Icon name="check" color={colors.success} />
            <Text style={[ui.label, s.flex]} accessibilityLiveRegion="polite">{notice}</Text>
            <Icon name="close" />
          </Pressable>}
          <LoadState state={q} kind="feed" />
        </>}
        ListEmptyComponent={q.data && (
          <View style={s.empty}>
            <Icon name="feed" size={42} color={accent} />
            <Text style={ui.heading}>Share the first moment</Text>
            <Text style={[ui.text, { textAlign: "center" }]}>Add a photo or clip to a verified walk, run or ride.</Text>
            <Button onPress={publish}>Create a post</Button>
          </View>
        )}
        renderItem={({ item }) => <FeedCard post={item} actions={actions} />}
        ListFooterComponent={q.data?.more ? <View style={s.inset}>
          <Button secondary disabled={q.loading} onPress={q.more}>Load more posts</Button>
        </View> : undefined}
      />
      {visible && (
        <Modal animationType="slide" onRequestClose={close}>
          <SafeAreaView style={ui.screen}>
            <View style={s.page}>
              {index >= 0 && (
                <View style={s.flex} onLayout={e => setHeight(Math.round(e.nativeEvent.layout.height))}
                  accessibilityElementsHidden={!!panel} importantForAccessibility={panel ? "no-hide-descendants" : "auto"}>
                  {height > 0 && <FlatList key={height} data={moments} pagingEnabled initialScrollIndex={index}
                    showsVerticalScrollIndicator={false} initialNumToRender={2} windowSize={3}
                    getItemLayout={(_, i) => ({ index: i, length: height, offset: height * i })}
                    keyExtractor={p => p.id}
                    onScrollBeginDrag={() => setPlaying("")}
                    onMomentumScrollEnd={e => {
                      const i = Math.round(e.nativeEvent.contentOffset.y / height);
                      if (moments[i]) setViewing(moments[i].id);
                      if (i >= moments.length - 2) {
                        setOrder(moments.map(p => p.id));
                        q.more();
                      }
                    }}
                    renderItem={({ item }) => (
                      <Moment post={item} actions={actions} height={height} playing={playing === item.id}
                        stop={() => setPlaying("")} />
                    )} />}
                  <View style={[s.bar, styles.viewerBar]}>
                    <Tool icon="down" label="Close moments" onPress={() => { setPlaying(""); setViewing(""); }} />
                    <Text style={[s.name, s.flex]}>Moments</Text>
                    <Text style={ui.label}>{index + 1} / {moments.length}</Text>
                  </View>
                </View>
              )}
              {panel && (
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"}
                  style={[styles.panel, index >= 0 && styles.over]}>
                  <View style={[s.bar, styles.panelTitle]}>
                    <Text style={[ui.heading, s.flex]}>{title}</Text>
                    <Tool icon="close" label="Close panel" onPress={close} />
                  </View>
                  {panel.type === "comments" ? (
                    <Comments key={panel.id} id={panel.id} me={me} refresh={q.reload} />
                  ) : (
                    <ScrollView contentContainerStyle={s.inset} keyboardShouldPersistTaps="handled">
                      {panel.type === "publish" || selected?.author_id === me ? (
                        <Publish me={me} edit={selected} complete={complete} />
                      ) : selected && (
                        <>
                          <Text style={ui.heading}>{selected.display_name}</Text>
                          <Button secondary onPress={() => message(selected.author_id)}>Message member</Button>
                          <Report id={selected.id} kind="post" />
                        </>
                      )}
                    </ScrollView>
                  )}
                </KeyboardAvoidingView>
              )}
            </View>
          </SafeAreaView>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  choice: { backgroundColor: colors.light, padding: 13, borderRadius: 15, minHeight: 60 },
  highlights: { gap: 9, paddingHorizontal: 12, paddingBottom: 4 },
  moment: { alignItems: "center", gap: 6, width: 72 },
  ring: { width: 66, height: 66, borderRadius: 33, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  marker: { backgroundColor: colors.canvas, borderRadius: 14, position: "absolute", right: -1, bottom: -1, padding: 5 },
  viewerBar: { position: "absolute", top: 8, left: 12, right: 18 },
  panel: { flex: 1, backgroundColor: colors.canvas },
  over: { ...StyleSheet.absoluteFill, top: "9%", borderTopLeftRadius: 24, borderTopRightRadius: 24,
    borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  panelTitle: { borderBottomWidth: 1, borderBottomColor: colors.border, paddingHorizontal: 18, paddingVertical: 10 },
});
