import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams } from "expo-router";
import { Icon } from "../../components/Icon";
import { Skeleton } from "../../components/Skeleton";
import { colors, useTheme } from "../../components/theme";
import { useAccountData } from "../Context";
import { checked, db, rpc, useAction, useData } from "../data";
import { Button, Confirm, Feedback, Photo, ui } from "../ui";
import type { Club, Conversation, Profile } from "../types";
import { inbox, timeLabel, type Room } from "./logic";
import { LoadState, RoomAvatar, s, Search, Tool, usePullRefresh } from "./shared";
import { Thread } from "./Thread";

type Filter = "All" | "Direct" | "Groups" | "Requests";
const filters: Filter[] = ["All", "Direct", "Groups", "Requests"];

function useReadMarkers(user: string) {
  const [seen, setSeen] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);
  const key = "paceclub:chat-seen:" + user;
  useEffect(() => {
    let live = true;
    void AsyncStorage.getItem(key).then(raw => {
      const saved = raw && JSON.parse(raw);
      if (live && saved && typeof saved === "object") setSeen(prev => ({ ...saved, ...prev }));
    }).catch(() => {}).finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [key]);
  useEffect(() => {
    if (ready) void AsyncStorage.setItem(key, JSON.stringify(seen)).catch(() => {});
  }, [key, ready, seen]);
  const mark = useCallback((id: string, last: string) => {
    setSeen(prev => prev[id] === last ? prev : { ...prev, [id]: last });
  }, []);
  return { mark, unread: (room: Room) => ready && !!room.last && !room.last.removed_at &&
    room.last.sender_id !== user && seen[room.c.id] !== room.last.id };
}

export function Chat() {
  const params = useLocalSearchParams<{ club?: string; member?: string }>();
  const [drafts] = useState(() => new Map<string, string>());
  const [pending] = useState(() => new Map<string, { text: string; uuid: string }>());
  return <Inbox key={params.club || params.member || "inbox"} params={params} drafts={drafts} pending={pending} />;
}

function Inbox({ params, drafts, pending }: {
  params: { club?: string; member?: string };
  drafts: Map<string, string>;
  pending: Map<string, { text: string; uuid: string }>;
}) {
  const me = useAccountData().data!.profile.id;
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<"inbox" | "new" | "blocked">(params.member ? "new" : "inbox");
  const [filter, setFilter] = useState<Filter>("All");
  const { primary, accent, tint } = useTheme();
  const action = useAction();
  const markers = useReadMarkers(me);
  const contacts = useData("chat-directory", async () => {
    const [profiles, clubs, blocks] = await Promise.all([
      db.from("profiles").select("id,display_name,avatar_path,clan_id").eq("is_active", true)
        .order("display_name").limit(1000),
      rpc<Club[]>("pc_club_directory"),
      db.from("user_blocks").select("blocked_id").eq("blocker_id", me),
    ]);
    return { profiles: checked(profiles) as Profile[], clubs,
      blocked: new Set((checked(blocks) as { blocked_id: string }[]).map(b => b.blocked_id)) };
  }, ["user_blocks", "club_members"]);
  const chats = useData("chat-previews", async () => checked(
    await db.from("conversations").select("*,messages(id,sender_id,body,created_at,removed_at)")
      .order("created_at", { referencedTable: "messages", ascending: false })
      .order("id", { referencedTable: "messages", ascending: false })
      .limit(1, { referencedTable: "messages" }).order("created_at", { ascending: false }),
  ) as Conversation[], ["conversations", "conversation_members", "messages"]);
  const people = useMemo(() => new Map(contacts.data?.profiles.map(p => [p.id, p])), [contacts.data]);
  const rooms = useMemo(() => {
    const directory = contacts.data;
    if (!directory || !chats.data) return [];
    return inbox(chats.data, me, people, directory.clubs)
      .filter(r => !r.peer || !directory.blocked.has(r.peer));
  }, [chats.data, contacts.data, me, people]);
  const active = rooms.find(room => selected === null
    ? (!!params.club && room.c.club_id === params.club) || (!!params.member && room.peer === params.member)
    : room.c.id === selected);
  const incoming = rooms.filter(r => r.incoming).length;
  const term = search.trim().toLowerCase();
  const visible = rooms.filter(room => {
    if (filter === "Requests" && !room.request) return false;
    if (filter === "Direct" && (!room.peer || room.request)) return false;
    if (filter === "Groups" && room.peer) return false;
    return (room.name + " " + room.preview).toLowerCase().includes(term);
  });
  const target = selected === null && mode === "new" && !term ? params.member : undefined;
  const contactsList = (contacts.data?.profiles ?? []).filter(p =>
    p.id !== me && !contacts.data?.blocked.has(p.id) && (!target || target === p.id) &&
    p.display_name.toLowerCase().includes(term));
  function navigate(next: typeof mode) {
    setMode(next);
    setSearch("");
    if (selected === null) setSelected("");
  }
  function refresh() {
    contacts.reload();
    chats.reload();
  }
  const pull = usePullRefresh(contacts.loading || chats.loading, refresh);
  const waiting = !contacts.error && !chats.error && (!contacts.data || !chats.data);
  function open(room: Room) {
    if (mode !== "inbox") navigate("inbox");
    setSelected(room.c.id);
  }
  function close() {
    setSelected("");
    if (mode === "new") navigate("inbox");
  }
  function invite(p: Profile) {
    const current = rooms.find(room => room.peer === p.id);
    if (current) return open(current);
    Confirm("Send a chat invitation?", p.display_name + " can accept or decline before you can message each other.", () => {
      void action.run(async () => {
        const id = await rpc<string>("pc_request_direct_chat", { p_other_user: p.id });
        navigate("inbox");
        setFilter("All");
        setSelected(id);
        chats.reload();
      }, "");
    });
  }
  function unblock(id: string) {
    Confirm("Unblock member?", "You may see each other’s posts and messages again.", () => void action.run(async () => {
      checked(await db.from("user_blocks").delete().eq("blocker_id", me).eq("blocked_id", id));
      refresh();
    }, ""));
  }
  const header = (
    <View style={s.inset}>
      <View style={s.bar}>
        {mode !== "inbox" && <Tool label="Back to chats" icon="back" onPress={() => navigate("inbox")} />}
        <Text style={[ui.title, s.flex]} adjustsFontSizeToFit numberOfLines={1}>
          {mode === "inbox" ? "Chats" : mode === "new" ? "New chat" : "Blocked members"}
        </Text>
        {mode === "inbox" && <>
          <Tool icon="shield" label="Blocked members" onPress={() => navigate("blocked")} />
          <Tool main icon="write" label="New conversation" onPress={() => navigate("new")} />
        </>}
      </View>
      {mode !== "blocked" && (
        <Search value={search} onChange={setSearch} label={mode === "new" ? "Find a member" : "Search chats and previews"} />
      )}
      {mode === "inbox" && !term && rooms.some(room => !room.request) && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {rooms.filter(room => !room.request).slice(0, 12).map(room => (
            <Pressable key={room.c.id} style={styles.shortcut} onPress={() => open(room)}
              accessibilityRole="button" accessibilityLabel={room.name}>
              <View style={[styles.ring, { borderColor: markers.unread(room) ? primary : colors.border }]}>
                <RoomAvatar room={room} size={50} />
              </View>
              <Text style={ui.caption} numberOfLines={1}>{room.name.split(" ")[0]}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {mode === "inbox" && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 5 }}>
          {filters.map(f => (
            <Pressable key={f} accessibilityRole="tab" accessibilityState={{ selected: f === filter }}
              style={[styles.filter, filter === f && { backgroundColor: tint }]} onPress={() => setFilter(f)}>
              <Text style={[ui.label, { color: filter === f ? accent : colors.muted }]}>
                {f}{f === "Requests" && !!incoming ? " · " + incoming : ""}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {mode === "new" && <Text style={ui.caption}>New chats start with an invitation. Both members must accept.</Text>}
      {!!target && <Button secondary onPress={() => setSelected("")}>Browse all members</Button>}
      {!!contacts.error && <LoadState state={contacts} />}
      {!!chats.error && <LoadState state={chats} />}
      {waiting && <Skeleton kind="chats" label="Loading conversations" />}
      <Feedback state={action} />
    </View>
  );
  const empty = !contacts.loading && !chats.loading && !contacts.error && !chats.error ? (
    <View style={s.empty}>
      <Icon name={mode === "blocked" ? "shield" : "chat"} size={34} color={accent} />
      <Text style={ui.label}>{term ? "No matches" : mode === "blocked" ? "No blocked members"
        : filter === "Requests" ? "No chat requests" : "No conversations here yet"}</Text>
      {mode === "inbox" && <Button secondary onPress={() => navigate("new")}>Start a chat</Button>}
    </View>
  ) : undefined;
  return (
    <View style={s.flex}>
      {mode === "inbox" ? (
        <FlatList data={visible} keyExtractor={r => r.c.id} ListHeaderComponent={header} ListEmptyComponent={empty}
          {...pull} keyboardShouldPersistTaps="handled"
          renderItem={({ item: room }) => {
            const unread = markers.unread(room) || room.incoming;
            const draft = drafts.get(room.c.id);
            return (
              <Pressable accessibilityRole="button" onPress={() => open(room)}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: tint }]}>
                <RoomAvatar room={room} />
                <View style={[s.flex, { gap: 5 }]}>
                  <View style={s.bar}>
                    <Text numberOfLines={1} style={[s.name, s.flex]}>{room.name}</Text>
                    <Text style={ui.caption}>{timeLabel(room.when)}</Text>
                  </View>
                  <View style={s.bar}>
                    <Text numberOfLines={1} style={[ui.text, s.flex, unread && styles.unread]}>
                      {draft && !room.request ? <Text style={{ color: accent }}>Draft · {draft}</Text> : room.preview}
                    </Text>
                    {unread && <View accessibilityLabel="Unread" style={[styles.dot, { backgroundColor: primary }]} />}
                  </View>
                </View>
              </Pressable>
            );
          }} />
      ) : (
        <FlatList key={mode} data={waiting ? [] : mode === "new" ? contactsList : [...(contacts.data?.blocked ?? [])]
          .map(id => people.get(id) ?? { id, display_name: "Member", avatar_path: null, clan_id: null })}
          keyExtractor={p => p.id} ListHeaderComponent={header} ListEmptyComponent={empty}
          keyboardShouldPersistTaps="handled" renderItem={({ item: person }) => (
            <Pressable accessibilityRole="button" disabled={action.busy} style={styles.row}
              onPress={() => mode === "blocked" ? unblock(person.id) : invite(person)}>
              <Photo avatar colorful bucket="avatars" path={person.avatar_path} name={person.display_name} size={48} />
              <Text numberOfLines={1} style={[s.name, s.flex]}>{person.display_name}</Text>
              <Text style={[ui.label, { color: accent }]}>{mode === "blocked" ? "Unblock"
                : rooms.some(room => room.peer === person.id) ? "Open" : "Invite"}</Text>
            </Pressable>
          )} />
      )}
      {active && (
        <Modal animationType="slide" onRequestClose={close}>
          <Thread key={active.c.id} room={active} me={me} people={people}
            close={close} refresh={refresh} reloadChats={chats.reload} mark={markers.mark} drafts={drafts} pending={pending} />
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  shortcut: { width: 68, alignItems: "center", gap: 5 },
  ring: { borderWidth: 2, padding: 3, borderRadius: 34 },
  filter: { paddingHorizontal: 13, minHeight: 42, justifyContent: "center", borderRadius: 22 },
  row: { paddingHorizontal: 18, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 13 },
  unread: { fontWeight: "700", color: colors.ink },
  dot: { width: 9, height: 9, borderRadius: 5 },
});
