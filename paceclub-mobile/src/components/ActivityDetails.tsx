import { useMemo, useState } from "react";
import { Image, Text, View } from "react-native";
import { savedPhoto } from "../activity/details";
import type { LocalActivity } from "../activity/model";
import { activityTitle } from "../activity/summary";
import { cancelled, useAction } from "../full/data";
import { pickPhoto, type PickedPhoto } from "../full/photos";
import { Card, Feedback, Field } from "../full/ui";
import { useRecorder } from "../providers/RecorderProvider";
import { Button, ui } from "./ActivityUI";
import { Icon } from "./Icon";
import { useTheme } from "./theme";

export function PhotoPreview({ photo }: { photo: PickedPhoto }) {
  return (
    <Image accessibilityLabel="Selected activity photo" source={{ uri: photo.uri }}
      style={{ width: "100%", height: 210, borderRadius: 14 }} />
  );
}

export function PhotoButtons({ choose, disabled }: {
  choose: (camera: boolean) => void; disabled: boolean;
}) {
  return (
    <View style={ui.row}>
      <Button secondary style={{ flexGrow: 1 }} disabled={disabled} onPress={() => choose(true)}>Take photo</Button>
      <Button secondary style={{ flexGrow: 1 }} disabled={disabled} onPress={() => choose(false)}>Choose photo</Button>
    </View>
  );
}

export function ActivityDetailsCard({ activity: a, editing, onEdit }: {
  activity: LocalActivity; editing: boolean; onEdit: (editing: boolean) => void;
}) {
  const { accent } = useTheme();
  const { saveDetails } = useRecorder();
  const action = useAction();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [change, setChange] = useState<PickedPhoto | null>();
  const photo = useMemo(() => savedPhoto(a.details?.photoName), [a.details?.photoName]);
  const preview = editing && change !== undefined ? change : photo;
  function edit() {
    setTitle(activityTitle(a));
    setDescription(a.details?.description ?? "");
    setChange(undefined);
    onEdit(true);
  }
  function choose(camera: boolean) {
    void action.run(async () => {
      const picked = await pickPhoto(camera);
      if (!picked) return cancelled;
      setChange(picked);
    }, "");
  }
  return (
    <Card>
      <View style={ui.between}>
        <Text style={ui.heading}>Activity details</Text>
        <View style={ui.row}>
          <Icon name="lock" size={15} color={accent} />
          <Text style={ui.caption}>On this phone</Text>
        </View>
      </View>
      {editing ? (
        <>
          <Field label="Title" value={title} onChange={setTitle} maxLength={100} />
          <Field label="Description" value={description} onChange={setDescription} multiline maxLength={1800} />
        </>
      ) : a.details?.description ? (
        <Text selectable style={ui.text}>{a.details.description}</Text>
      ) : null}
      {preview && <PhotoPreview photo={preview} />}
      {!preview && !!a.details?.photoName && change === undefined && (
        <Text style={ui.caption}>The saved photo is unavailable. Choose a replacement or remove it.</Text>
      )}
      {editing ? (
        <>
          <PhotoButtons disabled={action.busy} choose={choose} />
          {(preview || (a.details?.photoName && change === undefined)) && (
            <Button secondary disabled={action.busy} onPress={() => setChange(null)}>Remove photo</Button>
          )}
          <Text style={ui.caption}>Your edits stay on this phone. Saving here leaves any community post unchanged.</Text>
          <Feedback state={action} />
          <Button disabled={action.busy} onPress={() => void action.run(async () => {
            await saveDetails(a.id, { title, description, photo: change });
            onEdit(false);
          }, "Details saved on this phone.")}>
            {action.busy ? "Saving…" : "Save details"}
          </Button>
          <Button secondary disabled={action.busy} onPress={() => onEdit(false)}>Cancel</Button>
        </>
      ) : (
        <>
          {!a.details && <Text style={ui.text}>Give your {a.type} a title, add a note or save a photo.</Text>}
          {!!action.message && <Text style={ui.caption} accessibilityLiveRegion="polite">{action.message}</Text>}
          <Button secondary onPress={edit}>{a.details ? "Edit details" : "Add details"}</Button>
        </>
      )}
    </Card>
  );
}
