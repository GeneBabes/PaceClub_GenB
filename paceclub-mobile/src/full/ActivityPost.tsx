import { useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import type { LocalActivity } from "../activity/model";
import { savedPhoto } from "../activity/details";
import { postCaption } from "../activity/summary";
import { captionParts, clipLink } from "./community/logic";
import { PhotoButtons, PhotoPreview } from "../components/ActivityDetails";
import { cancelled, checked, db, rpc, useAction, useData } from "./data";
import { pickPhoto, uploadPhoto, type PickedPhoto } from "./photos";
import { Button, Choices, Confirm, Feedback, Field, Photo, ui } from "./ui";
import type { Club, Post } from "./types";

type ExistingPost = Pick<Post, "caption" | "photo_path" | "visibility" | "club_id">;
type EditorProps = {
  userId: string;
  activityId: string;
  local?: LocalActivity;
  onPublished: () => void;
};

export function ActivityPost(props: EditorProps) {
  const { activityId, userId } = props;
  // pc_publish_activity updates one post per activity. Load it first to
  // avoid silently replacing a caption, audience or photo from another device.
  const q = useData("activity-post-" + activityId, async () => {
    const existing = checked(await db.from("activity_posts")
      .select("caption,photo_path,visibility,club_id")
      .eq("author_id", userId).eq("activity_id", activityId).maybeSingle()) as ExistingPost | null;
    const clubs = (await rpc<Club[]>("pc_club_directory")).filter(c => c.my_role);
    return { existing, clubs };
  });
  if (!q.data) return (
    <>
      <Feedback state={q} />
      {!!q.error && <Button secondary onPress={q.reload}>Retry post details</Button>}
    </>
  );
  return <Editor key={userId + activityId} {...props} {...q.data} />;
}

function Editor({ userId, activityId, local, existing, clubs, onPublished }: EditorProps & {
  existing: ExistingPost | null; clubs: Club[];
}) {
  const initial = captionParts(existing?.caption ?? "");
  const [caption, setCaption] = useState(initial.text);
  const [url, setUrl] = useState(initial.clip?.url ?? "");
  const clip = clipLink(url.trim());
  const postText = [caption.trim(), clip?.url].filter(Boolean).join("\n\n");
  const invalid = (!!url.trim() && !clip) || postText.length > 2000;
  const [visibility, setVisibility] = useState(existing?.visibility ?? "private");
  const [club, setClub] = useState(existing?.club_id ?? "");
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [remotePhoto, setRemotePhoto] = useState(existing?.photo_path ?? null);
  const stored = useMemo(() => savedPhoto(local?.details?.photoName), [local?.details?.photoName]);
  const uploaded = useRef<{ uri: string; path: string } | null>(null);
  const action = useAction();
  const selectedClub = clubs.find(c => c.id === club);
  const audience = visibility === "private" ? "Only me"
    : visibility === "members" ? "All PaceClub members" : selectedClub?.name;
  function choose(camera: boolean) {
    void action.run(async () => {
      const picked = await pickPhoto(camera);
      if (!picked) return cancelled;
      setPhoto(picked);
    }, "");
  }
  function publish() {
    if (!audience || invalid) return;
    Confirm(existing ? "Update this post?" : "Save this post?",
      `${audience} · Activity summary${caption.trim() ? ", caption" : ""}${photo || remotePhoto ? ", photo" : ""}${clip ? ", " + clip.source + " link" : ""}. Your GPS route stays private.`,
      () => void action.run(async () => {
        let path = remotePhoto;
        if (photo) {
          if (uploaded.current?.uri !== photo.uri) {
            uploaded.current = {
              uri: photo.uri,
              path: await uploadPhoto(photo, userId + "/" + activityId),
            };
          }
          path = uploaded.current.path;
        }
        await rpc("pc_publish_activity", {
          p_id: activityId, p_caption: postText, p_visibility: visibility,
          p_club: visibility === "club" ? club : null, p_photo: path,
        });
        onPublished();
      }, "Post saved. Your GPS route stays private."),
    );
  }
  return (
    <View style={{ gap: 14 }}>
      <Text style={ui.label}>{existing ? "Edit your existing post" : "Create a post"}</Text>
      <Text style={ui.caption}>
        Your activity type and verified distance appear with your profile. Review your text and photo for location details.
      </Text>
      <Field label="Caption" value={caption} onChange={setCaption} multiline maxLength={2000} />
      {local && (
        <Button secondary disabled={action.busy} onPress={() => setCaption(postCaption(local))}>
          Use saved title and description
        </Button>
      )}
      {photo ? <PhotoPreview photo={photo} /> : remotePhoto ? <Photo path={remotePhoto} /> : null}
      {stored && stored.uri !== photo?.uri && (
        <Button secondary disabled={action.busy} onPress={() => setPhoto(stored)}>Use saved photo</Button>
      )}
      <PhotoButtons choose={choose} disabled={action.busy} />
      {!!(photo || remotePhoto) && (
        <Button secondary disabled={action.busy} onPress={() => { setPhoto(null); setRemotePhoto(null); }}>
          Remove photo from post
        </Button>
      )}
      <Field label="Video link (optional)" value={url} onChange={setUrl} maxLength={1500} keyboardType="url" />
      <Text style={[ui.caption, invalid && { color: "#ffb2b7" }]}>
        {postText.length > 2000 ? "Shorten the caption or link to fit 2,000 characters."
          : clip ? (clip.native ? "Plays in PaceClub from " : "Opens on ") + clip.source + ". The link is included in your post."
          : "Paste an Instagram Reel, TikTok or YouTube link. Public Cloudinary or Supabase MP4 links play in the app."}
      </Text>
      <Choices label="Who can see this post?" value={visibility} onChange={setVisibility}
        options={[
          { id: "private", label: "Only me" },
          { id: "members", label: "Members" },
          { id: "club", label: "Club" },
        ]} />
      {visibility === "club" && (clubs.length ? (
        <Choices label="Club" value={club} onChange={setClub}
          options={clubs.map(c => ({ id: c.id, label: c.name }))} />
      ) : <Text style={ui.text}>Join a club before sharing with one.</Text>)}
      <Button disabled={action.busy || !audience || invalid} onPress={publish}>
        {action.busy ? "Saving post…" : existing ? "Update post" : visibility === "private" ? "Save private post" : "Share post"}
      </Button>
      <Feedback state={action} />
    </View>
  );
}
