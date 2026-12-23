import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import type { PickedPhoto } from "../full/photos";
import type { ActivityDetails, LocalActivity } from "./model";
import { localStore } from "./store";

type Target = Pick<LocalActivity, "id" | "userId">;
export type DetailsDraft = Pick<ActivityDetails, "title" | "description"> & {
  // Omitted keeps the saved photo. Null explicitly removes it.
  photo?: PickedPhoto | null;
};

const formats = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

function photoFile(name?: string) {
  // Resolve relative to the current app sandbox, which can move on iOS.
  if (!name || !/^paceclub-[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(name)) return;
  return new File(Paths.document, name);
}

export function savedPhoto(name?: string): PickedPhoto | null {
  const file = photoFile(name);
  if (!file?.exists) return null;
  const extension = file.extension.slice(1).toLowerCase() as keyof typeof formats;
  return { uri: file.uri, extension, mime: formats[extension] };
}

export function removeSavedPhoto(name?: string) {
  const file = photoFile(name);
  if (file?.exists) file.delete();
}

export async function saveActivityDetails(target: Target, draft: DetailsDraft) {
  const title = draft.title.trim();
  const description = draft.description.trim();
  if (title.length > 100 || description.length > 1800)
    throw Error("Shorten the title or description before saving.");
  let newName: string | undefined;
  let oldName: string | undefined;
  let result;
  try {
    if (draft.photo) {
      const { uri, extension, mime } = draft.photo;
      const source = new File(uri);
      if (formats[extension as keyof typeof formats] !== mime)
        throw Error("Choose a JPG, PNG, or WebP photo.");
      if (!source.exists || !source.size || source.size > 5 * 1024 * 1024)
        throw Error("Choose an available photo of 5 MiB or less.");
      newName = `paceclub-${randomUUID()}.${extension}`;
      await source.copy(photoFile(newName)!);
    }
    result = await localStore.change(target, a => {
      if (a.phase !== "finished") throw Error("Finish the activity before editing it.");
      oldName = a.details?.photoName;
      const photoName = draft.photo === undefined ? oldName : newName;
      return { activity: { ...a, details: { title, description, photoName } } };
    });
    if (!result) throw Error("Activity not found on this phone.");
  } catch (error) {
    removeSavedPhoto(newName);
    throw error;
  }
  // Don't remove the previous image until the new reference is durable.
  if (oldName && oldName !== result.activity.details?.photoName) removeSavedPhoto(oldName);
  return result.activity;
}
