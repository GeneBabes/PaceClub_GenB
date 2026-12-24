require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { clipLink, captionParts, inbox, messageParts, quoteText, sameGroup, timeLabel, momentOrder } =
  require("../src/full/community/logic.ts");
const { activeCommunityTab, communityParams } = require("../src/full/community/tabs.ts");

test("community tabs switch in place from any existing community link", () => {
  for (const section of ["community", "chat", "clubs"]) {
    assert.equal(activeCommunityTab(section), section);
    assert.equal(activeCommunityTab(section, "unknown"), section);
    for (const tab of ["community", "chat", "clubs"]) {
      assert.equal(activeCommunityTab(section, communityParams(tab).tab), tab);
    }
  }
  assert.equal(activeCommunityTab("home", "clubs"), undefined);
  assert.equal(activeCommunityTab("profile", "chat"), undefined);
});

test("tab changes clear previous chat targets when router params are merged", () => {
  const member = communityParams("chat", { member: "runner" });
  assert.equal(member.member, "runner");
  const club = { ...member, ...communityParams("chat", { club: "team" }) };
  assert.equal(club.member, undefined);
  assert.equal(club.club, "team");
  assert.equal({ ...club, ...member }.club, undefined);
  for (const tab of ["community", "clubs", "chat"]) {
    const params = { ...club, ...communityParams(tab) };
    assert.deepEqual(params, { tab, member: undefined, club: undefined });
  }
});

test("only supported public MP4 links play natively and social links remain external", () => {
  for (const [url, source, native] of [
    ["https://res.cloudinary.com/team/video/upload/v42/park.mp4", "Cloudinary", true],
    ["https://example.supabase.co/storage/v1/object/public/videos/laps.MP4", "Supabase", true],
    ["https://www.tiktok.com/@member/video/11223", "TikTok", false],
    ["https://vt.tiktok.com/abcdef/", "TikTok", false],
    ["https://www.instagram.com/reel/abc_d/?igsh=abcd", "Instagram", false],
    ["https://youtube.com/shorts/abcd-1234", "YouTube", false],
    ["https://youtu.be/post", "YouTube", false],
    ["https://www.youtube.com/watch?v=abcd123", "YouTube", false],
  ]) {
    assert.deepEqual(clipLink(url), { url, source, native });
    assert.deepEqual(captionParts("Hill reps\n\n" + url), { text: "Hill reps", clip: { url, source, native } });
  }
});

test("unrecognized caption text, unsafe URLs and private storage paths never become playable", () => {
  for (const text of [
    "https://instagram.com.example.com/reel/ok", "https://vm.tiktok.com@other.example/abc/",
    "https://user:secret@www.instagram.com/reel/ok", "http://youtu.be/post",
    "file:///recording.mp4", "javascript:alert(0)", "https://127.0.0.1:9090/clip.mp4",
    "https://example.supabase.co/storage/v1/object/sign/videos/park.mp4?token=123",
    "https://res.cloudinary.com/team/image/upload/notvideo.mp4",
    "https://www.youtube.com/redirect?q=other", "https://youtu.be/video is a link", "",
  ]) {
    assert.equal(clipLink(text), null);
    assert.deepEqual(captionParts(text), { text, clip: null });
  }
});

const base = Date.UTC(2026, 5, 21, 3, 30);
const stamp = ms => new Date(base + ms).toISOString();
const msg = (ms, sender = "them") => ({ id: String(ms), sender_id: sender, body: "Great run", created_at: stamp(ms), removed_at: null });
const globalRoom = { id: "group", type: "global", created_at: stamp(0), messages: [] };
const direct = { ...globalRoom, id: "dm", type: "direct", direct_user_a: "them", direct_user_b: "me",
  direct_status: "active", requested_by: "them", messages: [msg(8000)] };
const people = new Map([["them", { display_name: "Lee", avatar_path: "profile.jpg" }]]);

test("the inbox orders by recent messages, resolves each chat type and identifies the other participant", () => {
  const rooms = inbox([
    { ...globalRoom, messages: [msg(5000)] },
    { ...globalRoom, id: "club", type: "club", club_id: "team", messages: [msg(9000, "me")] },
    direct, { ...globalRoom, id: "clan", type: "clan", clan_id: 3 },
  ], "me", people, [{ id: "team", name: "Trail club" }]);
  assert.deepEqual(rooms.map(r => r.name), ["Trail club", "Lee", "Everyone", "Constantia"]);
  assert.equal(rooms[0].preview, "You · Great run");
  assert.equal(rooms[1].peer, "them");
  assert.equal(rooms[1].avatar, "profile.jpg");
  assert.equal(rooms[2].preview, "Lee · Great run");
  assert.equal(rooms[3].preview, "Clan chat");
  assert.equal(inbox([direct], "them", people, [])[0].peer, "me");
});

test("pending, outgoing and declined invitations never preview message content", () => {
  for (const [status, sender, incoming] of [
    ["pending", "them", true], ["pending", "me", false], ["declined", "them", false],
  ]) {
    const [room] = inbox([{ ...direct, direct_status: status, requested_by: sender }], "me", people, []);
    assert.equal(room.incoming, incoming);
    assert.equal(room.request, true);
    assert.equal(room.last, undefined);
    assert.doesNotMatch(room.preview, /Great run/);
  }
});

test("quote replies stay readable as text and removed messages cannot be quoted or previewed", () => {
  const original = { ...msg(0), body: "First\nlap 💪" };
  const body = quoteText(original) + "Keep going!";
  assert.deepEqual(messageParts({ ...msg(2000), body }), { quote: "First lap 💪", body: "Keep going!" });
  const removed = { ...original, removed_at: stamp(2000) };
  assert.equal(quoteText(removed), "");
  assert.equal(messageParts(removed).body, "Message removed");
  assert.equal(inbox([{ ...direct, messages: [removed] }], "me", people, [])[0].preview, "Message removed");
  assert.ok(quoteText({ ...original, body: "💪".repeat(800) }).length < 190);
});

test("bubbles group only nearby messages by the same sender", () => {
  assert.equal(sameGroup(msg(1000), msg(0)), true);
  assert.equal(sameGroup(msg(1000), msg(0, "me")), false);
  assert.equal(sameGroup(msg(300000), msg(0)), false);
  assert.equal(sameGroup(msg(5000)), false);
  assert.equal(timeLabel(stamp(0), base + 120000), "2m");
});

test("a live refresh keeps the current post in place, updates kudos and drops unavailable posts", () => {
  const fresh = [{ id: "new" }, { id: "first", kudos: 3 }, { id: "viewing", kudos: 10 }];
  const next = momentOrder(fresh, ["first", "viewing", "removed"]);
  assert.deepEqual(next.map(post => post.id), ["first", "viewing", "new"]);
  assert.equal(next[1].kudos, 10);
  assert.equal(fresh[0].id, "new");
});
