import type { Club, Conversation, Message, Profile } from "../types";
import { CLANS } from "../onboarding-rules";

export type Clip = { url: string; source: "Instagram" | "TikTok" | "YouTube" | "Cloudinary" | "Supabase"; native: boolean };

// Share ordinary links in captions so the same post stays readable on web.
// Never load arbitrary caption URLs or treat an external page as a video file.
export function clipLink(value: string): Clip | null {
  if (!/^https:\/\/[^\s\\]+$/i.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.port || url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const path = url.pathname;
    const link = (source: Clip["source"], native = false) => ({ url: value, source, native });
    if (host === "instagram.com" && /^\/(reel|reels|p)\/[\w-]+\/?$/.test(path)) return link("Instagram");
    if ((host === "tiktok.com" && /^\/(@[\w.-]+\/video\/\d+|t\/[\w-]+)\/?$/.test(path)) ||
        (["vm.tiktok.com", "vt.tiktok.com"].includes(host) && /^\/[\w-]+\/?$/.test(path))) return link("TikTok");
    if ((host === "youtu.be" && /^\/[\w-]+\/?$/.test(path)) ||
        (["youtube.com", "m.youtube.com"].includes(host) &&
        (/^\/shorts\/[\w-]+\/?$/.test(path) || (path === "/watch" && url.searchParams.get("v"))))) return link("YouTube");
    if (/\.mp4$/i.test(path)) {
      if (host === "res.cloudinary.com" && /^\/[\w-]+\/video\/upload\//.test(path)) return link("Cloudinary", true);
      if (/^[a-z0-9-]+\.supabase\.co$/.test(host) && path.startsWith("/storage/v1/object/public/")) return link("Supabase", true);
    }
  } catch { /* Invalid links stay as plain caption text. */ }
  return null;
}

export function captionParts(caption: string) {
  const last = caption.trim().split(/\s+/).pop() ?? "";
  const clip = clipLink(last);
  return { text: clip ? caption.slice(0, caption.lastIndexOf(last)).trim() : caption, clip };
}

export function timeLabel(iso: string, now = Date.now()) {
  const elapsed = Math.max(0, now - Date.parse(iso));
  if (elapsed < 60000) return "now";
  if (elapsed < 3600000) return Math.floor(elapsed / 60000) + "m";
  if (elapsed < 86400000) return Math.floor(elapsed / 3600000) + "h";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function quoteText(message: Message) {
  if (message.removed_at) return "";
  const text = message.body.replace(/\s+/g, " ").trim();
  return "› " + Array.from(text).slice(0, 90).join("") + (Array.from(text).length > 90 ? "…" : "") + "\n";
}

export function messageParts(message: Message) {
  if (message.removed_at) return { quote: "", body: "Message removed" };
  const split = message.body.indexOf("\n");
  return message.body.startsWith("› ") && split > 2
    ? { quote: message.body.slice(2, split), body: message.body.slice(split + 1) }
    : { quote: "", body: message.body };
}

export function sameGroup(a: Message, b?: Message) {
  return !!b && a.sender_id === b.sender_id &&
    Math.abs(Date.parse(a.created_at) - Date.parse(b.created_at)) < 5 * 60000 &&
    new Date(a.created_at).toDateString() === new Date(b.created_at).toDateString();
}

export function inbox(conversations: Conversation[], user: string, people: Map<string, Profile>, clubs: Club[]) {
  return conversations.map(c => {
    const peer = c.type === "direct" ? (c.direct_user_a === user ? c.direct_user_b : c.direct_user_a) : null;
    const profile = peer ? people.get(peer) : null;
    const name = c.type === "global" ? "Everyone"
      : c.type === "club" ? clubs.find(club => club.id === c.club_id)?.name ?? "Club"
      : c.type === "clan" ? CLANS.find(clan => clan.id === c.clan_id)?.name ?? "Clan"
      : profile?.display_name ?? "Member";
    const request = c.type === "direct" && c.direct_status !== "active";
    const incoming = request && c.direct_status === "pending" && c.requested_by !== user;
    const last = request ? undefined : c.messages[0];
    const kind = peer ? "Direct message" : c.type === "global" ? "Community chat" : c.type === "clan" ? "Clan chat" : "Club chat";
    const sender = !last ? "" : last.sender_id === user ? "You · " : peer ? "" :
      (people.get(last.sender_id)?.display_name ?? "Member") + " · ";
    const preview = request ? c.direct_status === "declined" ? "Invitation declined"
      : incoming ? "Wants to chat with you" : "Invitation sent"
      : last ? sender + messageParts(last).body : kind;
    return { c, peer, name, kind, avatar: profile?.avatar_path ?? null, request, incoming, last, preview,
      when: last?.created_at ?? c.created_at };
  }).sort((a, b) => Date.parse(b.when) - Date.parse(a.when));
}
export type Room = ReturnType<typeof inbox>[number];

// A realtime insert at the top of a feed shouldn't change which photo is
// under the user's finger. Only keep posts the fresh query still permits.
export function momentOrder<T extends { id: string }>(posts: T[], initial: string[]) {
  const current = new Map(posts.map(p => [p.id, p]));
  const ordered: T[] = [];
  for (const id of initial) {
    const row = current.get(id);
    if (row) ordered.push(row);
    current.delete(id);
  }
  return ordered.concat([...current.values()]);
}
