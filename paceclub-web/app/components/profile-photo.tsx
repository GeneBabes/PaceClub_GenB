"use client";

import { createContext, useEffect, useState } from "react";
import type { browserClient } from "@/lib/supabase/browser";

type Photo = { path: string; url: string | null; error: string };

export function useProfilePhoto(initialPath: string | null, client: typeof browserClient) {
  const [path, setPath] = useState(initialPath);
  const [photo, setPhoto] = useState<Photo | null>(null);
  useEffect(() => setPath(initialPath), [initialPath]);

  useEffect(() => {
    if (!path) return;
    let live = true;
    const refresh = async () => {
      try {
        const { data, error } = await client().storage.from("avatars").createSignedUrl(path, 300);
        if (live) setPhoto({ path, url: data?.signedUrl ?? null, error: error?.message ?? "" });
      } catch {
        if (live) setPhoto({ path, url: null, error: "Could not load your profile picture." });
      }
    };
    void refresh();
    const timer = setInterval(refresh, 240_000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [client, path]);

  const current = photo?.path === path ? photo : null;
  const url = current?.url ?? null;
  function onError() {
    setPhoto(previous => previous?.url === url && previous
      ? { ...previous, url: null, error: "Could not load your profile picture." }
      : previous);
  }
  return { url, error: current?.error ?? "", setPath, onError };
}

export const ProfilePhotoContext = createContext<ReturnType<typeof useProfilePhoto> | null>(null);
