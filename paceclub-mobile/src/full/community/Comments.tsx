import { useRef, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { colors, useTheme } from "../../components/theme";
import { checked, db, useAction } from "../data";
import { Button, Confirm, Feedback, Photo, ui } from "../ui";
import type { Profile } from "../types";
import { timeLabel } from "./logic";
import { Composer, LoadState, Report, s, useWindowed } from "./shared";

type Comment = {
  id: string; user_id: string; body: string; removed_at: string | null; created_at: string;
  profiles: Pick<Profile, "display_name" | "avatar_path"> | null;
};

export function Comments({ id, me, refresh }: { id: string; me: string; refresh: () => void }) {
  const [body, setBody] = useState("");
  const [reporting, setReporting] = useState("");
  const list = useRef<FlatList<Comment>>(null);
  const { accent } = useTheme();
  const action = useAction();
  const q = useWindowed("comments-" + id, 25, ["post_comments"], async (offset, size) =>
    checked(await db.from("post_comments")
      .select("id,user_id,body,removed_at,created_at,profiles(display_name,avatar_path)")
      .eq("post_id", id).is("removed_at", null)
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(offset, offset + size - 1)) as unknown as Comment[]);
  function send() {
    if (!body.trim()) return;
    void action.run(async () => {
      checked(await db.from("post_comments").insert({ post_id: id, user_id: me, body: body.trim() }));
      setBody("");
      q.reload();
      refresh();
      list.current?.scrollToOffset({ offset: 0 });
    }, "");
  }
  function remove(comment: string) {
    Confirm("Delete comment?", "Your comment will be removed.", () => void action.run(async () => {
      checked(await db.from("post_comments").delete().eq("user_id", me).eq("id", comment));
      q.reload();
      refresh();
    }, ""));
  }
  return (
    <>
      <LoadState state={q} />
      <FlatList ref={list} data={q.data?.rows ?? []} keyExtractor={c => c.id} style={s.flex}
        contentContainerStyle={s.inset} keyboardShouldPersistTaps="handled"
        ListEmptyComponent={q.data && <Text style={ui.text}>Be the first to leave a comment.</Text>}
        ListFooterComponent={q.data?.more ? <Button secondary onPress={q.more} disabled={q.loading}>Older comments</Button> : undefined}
        renderItem={({ item: c }) => (
          <View style={[s.bar, { alignItems: "flex-start" }]}>
            <Photo avatar colorful bucket="avatars" name={c.profiles?.display_name ?? "Member"}
              path={c.profiles?.avatar_path ?? null} size={37} />
            <View style={s.flex}>
              <View style={ui.between}>
                <Text style={ui.label}>{c.profiles?.display_name ?? "Member"}</Text>
                <Text style={ui.caption}>{timeLabel(c.created_at)}</Text>
              </View>
              <Text selectable style={[ui.text, { color: colors.ink }]}>{c.body}</Text>
              <Pressable disabled={action.busy} accessibilityRole="button"
                onPress={() => c.user_id === me ? remove(c.id) : setReporting(reporting === c.id ? "" : c.id)}>
                <Text style={[ui.link, { color: accent, fontSize: 12 }]}>
                  {c.user_id === me ? "Delete" : reporting === c.id ? "Cancel report" : "Report"}
                </Text>
              </Pressable>
              {reporting === c.id && <Report id={c.id} kind="comment" />}
            </View>
          </View>
        )} />
      <Feedback state={action} />
      <View style={[s.separator, { padding: 12 }]}>
        <Composer value={body} onChange={setBody} send={send} busy={action.busy}
          placeholder="Add a comment…" limit={1000} />
      </View>
    </>
  );
}
