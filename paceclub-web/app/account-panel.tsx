"use client";
import { Camera, LogOut } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { browserClient } from "@/lib/supabase/browser";
import { getClan, type Profile } from "@/lib/onboarding";

export type { Profile } from "@/lib/onboarding";
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export default function AccountPanel({
  profile,
  signedIn,
  email,
  initialError,
  continueHref = null,
  cosmetics = [],
  profilePage = false,
}: {
  profile: Profile | null;
  signedIn: boolean;
  email: string;
  initialError: string;
  continueHref?: string | null;
  cosmetics?: string[];
  profilePage?: boolean;
}) {
  const router = useRouter();
  const [supabase] = useState(browserClient);
  const [path, setPath] = useState(profile?.avatar_path ?? null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(profile?.display_name || "");
  const [message, setMessage] = useState(initialError);

  useEffect(() => {
    let live = true;
    setAvatar(null);
    if (!path || !profile?.is_active) return;
    async function refresh() {
      const { data, error } = await supabase.storage
        .from("avatars")
        .createSignedUrl(path!, 300);
      if (live) {
        setAvatar(data?.signedUrl ?? null);
        if (error) setMessage(error.message);
      }
    }
    void refresh();
    const timer = setInterval(() => void refresh(), 240_000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [path, profile?.is_active, supabase]);

  async function login(provider: "google" | "facebook") {
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        ...(provider === "facebook" ? { scopes: "email" } : {}),
      },
    });
    if (error) {
      setMessage(error.message);
      toast.error("Please try again", { description: error.message });
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage(error.message);
      toast.error("Please try again", { description: error.message });
      setBusy(false);
    } else window.location.assign("/");
  }

  async function upload(file: File) {
    if (!profile) return;
    setBusy(true);
    setMessage("");
    const notice = toast.loading("Updating your profile picture…");
    try {
      const extension = extensions[file.type];
      if (!extension) throw new Error("Choose a JPG, PNG, or WebP image.");
      if (file.size > 2 * 1024 * 1024)
        throw new Error("Choose an image smaller than 2 MiB.");
      const newPath = `${profile.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(newPath, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const { error: saveError } = await supabase
        .from("profiles")
        .update({ avatar_path: newPath })
        .eq("id", profile.id)
        .select("id")
        .single();
      if (saveError) {
        await supabase.storage.from("avatars").remove([newPath]);
        throw saveError;
      }
      setPath(newPath);
      setMessage("");
      toast.success("Profile picture saved.", { id: notice });
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed. Please try again.";
      setMessage(message);
      toast.error("Photo could not be saved", { id: notice, description: message });
    } finally {
      setBusy(false);
    }
  }

  const photoInput = (
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      disabled={busy}
      onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (file) void upload(file);
      }}
    />
  );

  return (
    <section className="card">
      {!signedIn ? (
        <>
          <h2>Welcome to PaceClub</h2>
          <p>Use your account to get started.</p>
          <button disabled={busy} onClick={() => void login("google")}>
            Continue with Google
          </button>
          {process.env.NEXT_PUBLIC_ENABLE_FACEBOOK === "true" && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() => void login("facebook")}
            >
              Continue with Facebook
            </button>
          )}
        </>
      ) : (
        <>
          {profile && (
            <>
              <div className="profile-identity">
                <div className="profile-photo">
                  {avatar ? (
                    <img
                      className="avatar"
                      style={
                        cosmetics.some((id) => id.endsWith("0003"))
                          ? { outline: "4px solid #cfaa49" }
                          : undefined
                      }
                      src={avatar}
                      alt={`${profile.display_name}'s profile picture`}
                    />
                  ) : (
                    <div
                      className="avatar placeholder"
                      style={
                        cosmetics.some((id) => id.endsWith("0003"))
                          ? { outline: "4px solid #cfaa49" }
                          : undefined
                      }
                    >
                      {profile.display_name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  {profilePage && profile.is_active && (
                    <label className="profile-camera" title="Change profile picture">
                      <Camera size={17} aria-hidden="true" />
                      <span className="sr-only">Change profile picture</span>
                      {photoInput}
                    </label>
                  )}
                </div>
                <div>
                  <h2>{profilePage ? profile.display_name : "Hello, " + profile.display_name}</h2>
                  {profilePage && <p>{email}</p>}
                  {cosmetics.some((id) => id.endsWith("0004")) && (
                    <p className="badge">? Trail explorer</p>
                  )}
                </div>
              </div>
              {profilePage && <p className="profile-hint">Use the camera icon to upload a JPG, PNG or WebP up to 2 MiB.</p>}
              {profile.is_active && !continueHref && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true);
                    setMessage("");
                    const notice = toast.loading("Saving your name…");
                    try {
                      const result = await supabase
                        .from("profiles")
                        .update({ display_name: name.trim() })
                        .eq("id", profile.id)
                        .select("id")
                        .single();
                      if (result.error) throw result.error;
                      toast.success("Display name saved.", { id: notice });
                      router.refresh();
                    } catch (error) {
                      toast.error("Name could not be saved", { id: notice, description: error instanceof Error ? error.message : "Please try again." });
                      setMessage(
                        error instanceof Error
                          ? error.message
                          : "Name could not be saved.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <label>
                    Display name
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={80}
                      minLength={1}
                      required
                    />
                  </label>
                  <button disabled={busy || !name.trim() || name.trim() === profile.display_name}>
                    Save name
                  </button>
                </form>
              )}
              {!profilePage && <p>{email}</p>}
              {!profilePage && <p className="badge">
                {getClan(profile.clan_id)?.name ?? "Your clan is waiting"}
              </p>}
              {continueHref && (
                <Link className="button-link" href={continueHref}>
                  Find my clan <span aria-hidden="true">→</span>
                </Link>
              )}
              {!profilePage && (profile.is_active ? (
                <label className="upload-label">
                  Choose a profile picture
                  {photoInput}
                </label>
              ) : (
                <p>
                  Your account is inactive. Contact your project administrator.
                </p>
              ))}
            </>
          )}
          <button
            className="secondary"
            disabled={busy}
            onClick={() => void logout()}
          >
            {profilePage && <LogOut size={16} aria-hidden="true" />}
            Sign out
          </button>
        </>
      )}
      {busy && <p role="status">Please wait…</p>}
      {message && (
        <p className="message" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
