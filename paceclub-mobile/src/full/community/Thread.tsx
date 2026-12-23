import { useEffect, useRef, useState } from "react";
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { randomUUID } from "expo-crypto";
import { Backdrop, colors, useTheme } from "../../components/theme";
import { Icon } from "../../components/Icon";
import { useAccountData } from "../Context";
import { checked, db, rpc, useAction } from "../data";
import type { Message, Profile } from "../types";
import { Button, Card, Confirm, Feedback, Photo, ui } from "../ui";
import { messageParts, quoteText, sameGroup, type Room } from "./logic";
import { Composer, LoadState, Report, RoomAvatar, s, Search, Tool, useWindowed } from "./shared";

type Props = {
  room: Room; me: string; people: Map<string, Profile>; close: () => void; refresh: () => void;
  reloadChats: () => void;
  drafts: Map<string, string>; mark: (id: string, last: string) => void;
  pending: Map<string, { text: string; uuid: string }>;
};

export function Thread(props: Props) {
  const { room, me, close, refresh } = props;
  const [info, setInfo] = useState(false);
  const [searching, setSearching] = useState(false);
  const action = useAction();
  function respond(accept: boolean) {
    void action.run(async () => {
      await rpc("pc_respond_direct_chat", { p_conversation_id: room.c.id, p_accept: accept });
      refresh();
      if (!accept) close();
    }, "");
  }
  function block() {
    Confirm("Block " + room.name + "?", "Both accounts will lose access to this conversation.", () => {
      void action.run(async () => {
        checked(await db.from("user_blocks").insert({ blocker_id: me, blocked_id: room.peer }));
        props.drafts.delete(room.c.id);
        props.pending.delete(room.c.id);
        close();
        refresh();
      }, "");
    });
  }
  return (
    <SafeAreaView style={ui.screen}>
      <Backdrop />
      <KeyboardAvoidingView style={s.page} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={[s.bar, styles.header]}>
          <Tool label="Back to chats" icon="back" onPress={close} />
          <RoomAvatar room={room} size={40} />
          <View style={s.flex}>
            <Text style={s.name} numberOfLines={1}>{room.name}</Text>
            <Text style={ui.caption}>{room.request ? "Chat request" : room.kind}</Text>
          </View>
          {!room.request && <Tool label="Search messages" icon="search" selected={searching}
            onPress={() => setSearching(!searching)} />}
          {!!room.peer && <Tool label="Conversation options" icon="more" selected={info}
            onPress={() => { Keyboard.dismiss(); setInfo(!info); }} />}
        </View>
        {info && <View style={s.inset}>
          <Button danger disabled={action.busy} onPress={block}>Block member</Button>
        </View>}
        <Feedback state={action} />
        {room.request ? (
          <ScrollView contentContainerStyle={s.inset}>
            <Card>
              <RoomAvatar room={room} size={72} />
              <Text style={ui.heading}>{room.name}</Text>
              <Text style={ui.text}>{room.preview}. Messages are available after both members accept.</Text>
              {room.incoming && (
                <View style={s.bar}>
                  <Button style={s.flex} disabled={action.busy} onPress={() => respond(true)}>Accept</Button>
                  <Button style={s.flex} secondary disabled={action.busy} onPress={() => respond(false)}>Decline</Button>
                </View>
              )}
            </Card>
          </ScrollView>
        ) : <Messages {...props} searching={searching} endSearch={() => setSearching(false)} />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const reactions = ["❤️", "👏", "🔥", "😂", "🙌", "💪", "🏃", "👍"];

function Messages({ room, me, people, drafts, pending, mark, reloadChats, searching, endSearch }:
  Props & { searching: boolean; endSearch: () => void }) {
  const id = room.c.id;
  const list = useRef<FlatList<Message>>(null);
  const [body, setBody] = useState(() => drafts.get(id) ?? "");
  const [selected, setSelected] = useState("");
  const [reply, setReply] = useState("");
  const [term, setTerm] = useState("");
  const [emoji, setEmoji] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [away, setAway] = useState(false);
  const { primary, accent, tint } = useTheme();
  const sage = useAccountData().data?.items.some(i => i.type === "chat_bubble");
  const sending = useAction();
  const q = useWindowed("messages-" + id, 40, ["messages"], async (offset, count) =>
    checked(await db.from("messages").select("id,body,sender_id,created_at,removed_at")
      .eq("conversation_id", id).order("created_at", { ascending: false })
      .order("id", { ascending: false }).range(offset, offset + count - 1)) as Message[]);
  const all = q.data?.rows ?? [];
  const result = searching && term.trim() ? all.filter(m =>
    !m.removed_at && m.body.toLowerCase().includes(term.trim().toLowerCase())) : all;
  const chosen = all.find(m => m.id === selected && !m.removed_at);
  const responding = all.find(m => m.id === reply && !m.removed_at);
  const quote = responding ? quoteText(responding) : "";
  const latest = all[0]?.id;
  useEffect(() => {
    if (latest && !away && !searching) mark(id, latest);
  }, [latest, away, searching, mark, id]);
  function change(text: string) {
    setBody(text);
    if (text) drafts.set(id, text);
    else drafts.delete(id);
  }
  function send() {
    const text = quote + body.trim();
    if (!body.trim() || text.length > 2000 || sending.busy) return;
    const retry = pending.get(id);
    const clientId = retry?.text === text ? retry.uuid : randomUUID();
    pending.set(id, { text, uuid: clientId });
    void sending.run(async () => {
      await rpc("pc_send_message", { p_conversation_id: id, p_body: text, p_client_message_id: clientId });
      if (pending.get(id)?.uuid === clientId) pending.delete(id);
      if (drafts.get(id) === body) change("");
      setReply("");
      setEmoji(false);
      setTerm("");
      endSearch();
      q.reload();
      reloadChats();
      list.current?.scrollToOffset({ offset: 0 });
    }, "");
  }
  return (
    <>
      {searching && <View style={s.inset}>
        <Search label="Search loaded messages" value={term} onChange={setTerm} />
      </View>}
      <LoadState state={q} />
      <FlatList ref={list} data={result} inverted style={s.flex} keyExtractor={m => m.id}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        onScroll={event => setAway(event.nativeEvent.contentOffset.y > 180)} scrollEventThrottle={120}
        contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10 }}
        ListFooterComponent={q.data?.more ? (
          <Button secondary disabled={q.loading} onPress={q.more}>{q.loading ? "Loading…" : "Older messages"}</Button>
        ) : undefined}
        ListEmptyComponent={q.data && <Text style={[ui.text, styles.day]}>
          {searching ? "No matching messages" : "Start the conversation"}
        </Text>}
        renderItem={({ item: m, index }) => {
          const older = result[index + 1], newer = result[index - 1];
          const first = !sameGroup(m, older), last = !sameGroup(m, newer);
          const day = new Date(m.created_at);
          const mine = m.sender_id === me;
          const p = people.get(m.sender_id);
          const { quote: quoted, body: message } = messageParts(m);
          const ink = mine && !sage ? colors.dark : colors.ink;
          const bubble = mine ? sage ? "#284338" : primary : colors.surface;
          return (
            <View>
              {(!older || day.toDateString() !== new Date(older.created_at).toDateString()) &&
                <Text style={[ui.caption, styles.day]}>{day.toLocaleDateString(undefined,
                  { weekday: "short", month: "short", day: "numeric" })}</Text>}
              <View style={[styles.row, { justifyContent: mine ? "flex-end" : "flex-start", marginTop: first ? 10 : 2 }]}>
                {!mine && <View style={{ width: 30 }}>{last &&
                  <Photo avatar colorful bucket="avatars" path={p?.avatar_path ?? null} name={p?.display_name ?? "Member"} size={30} />}
                </View>}
                <View style={{ maxWidth: "79%", gap: 3, alignItems: mine ? "flex-end" : "flex-start" }}>
                  {!mine && first && !room.peer &&
                    <Text style={[ui.caption, { marginLeft: 8, color: accent }]}>{p?.display_name ?? "Athlete"}</Text>}
                  <Pressable disabled={!!m.removed_at || sending.busy} accessibilityRole="button"
                    accessibilityHint="Tap for reply and message options" onPress={() => {
                      Keyboard.dismiss(); setSelected(selected === m.id ? "" : m.id); setReporting(false);
                    }}
                    style={[styles.bubble, { backgroundColor: bubble,
                      borderBottomRightRadius: mine ? 5 : 19, borderBottomLeftRadius: mine ? 19 : 5 },
                      selected === m.id && { borderColor: colors.ink }]}>
                    {!!quoted && <Text numberOfLines={2} style={[styles.quote, { color: ink, borderLeftColor: ink }]}>{quoted}</Text>}
                    <Text style={[styles.message, { color: ink }, !!m.removed_at && { fontStyle: "italic" }]}>{message}</Text>
                  </Pressable>
                  {(last || selected === m.id) && <Text style={[ui.caption, styles.time]}>
                    {day.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                  </Text>}
                </View>
              </View>
            </View>
          );
        }} />
      {away && <Pressable accessibilityRole="button" style={[s.bar, styles.jump, { backgroundColor: colors.surface }]}
        onPress={() => list.current?.scrollToOffset({ offset: 0 })}>
        <Icon name="down" size={17} /><Text style={ui.label}>Latest</Text>
      </Pressable>}
      <View style={[s.separator, styles.dock]}>
        {chosen ? (
          <>
            <View style={s.bar}>
              <Text numberOfLines={1} style={[ui.caption, s.flex]}>{messageParts(chosen).body}</Text>
              <Tool label="Close message actions" icon="close" onPress={() => setSelected("")} />
            </View>
            {reporting ? <Report key={chosen.id} id={chosen.id} kind="message" /> : (
              <View style={s.bar}>
                <Button secondary style={s.flex} onPress={() => { setReply(chosen.id); setSelected(""); }}>Quote reply</Button>
                {chosen.sender_id !== me &&
                  <Button danger style={s.flex} onPress={() => setReporting(true)}>Report</Button>}
              </View>
            )}
          </>
        ) : (
          <>
            {responding && <View style={[s.bar, { backgroundColor: tint, borderRadius: 14, paddingLeft: 10 }]}>
              <Icon name="reply" color={accent} size={17} />
              <Text style={[ui.caption, s.flex]} numberOfLines={1}>{responding.body}</Text>
              <Tool label="Cancel reply" icon="close" onPress={() => setReply("")} />
            </View>}
            {emoji && <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}>
              {reactions.map(symbol => (
                <Pressable key={symbol} accessibilityRole="button" accessibilityLabel={"Add " + symbol}
                  style={s.tool} disabled={sending.busy || body.length + quote.length + symbol.length > 2000}
                  onPress={() => change(body + symbol)}>
                  <Text style={{ fontSize: 24 }}>{symbol}</Text>
                </Pressable>
              ))}
            </ScrollView>}
            <Feedback state={sending} />
            {body.length + quote.length > 2000 && <Text style={ui.caption}>Shorten the message or cancel the quote.</Text>}
            <Composer value={body} onChange={change} send={send} limit={2000 - quote.length}
              busy={sending.busy} placeholder="Message" leading={
                <Tool icon="smile" label="Emoji" selected={emoji} onPress={() => setEmoji(!emoji)} />
              } />
          </>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 8 },
  row: { flexDirection: "row", alignItems: "flex-end", gap: 7 },
  bubble: { borderRadius: 19, paddingHorizontal: 14, paddingVertical: 9, gap: 6, borderWidth: 1, borderColor: "transparent" },
  message: { fontSize: 16, lineHeight: 22 },
  quote: { paddingLeft: 8, borderLeftWidth: 2, opacity: 0.78, fontSize: 13 },
  day: { marginVertical: 16, alignSelf: "center" },
  time: { paddingHorizontal: 7, fontSize: 11 },
  dock: { padding: 10, gap: 8, backgroundColor: colors.canvas },
  jump: { alignSelf: "center", paddingVertical: 9, paddingHorizontal: 14, borderRadius: 24, margin: 5 },
});
