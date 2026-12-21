"use client";
import { Analytics, Notifications, Overview, Rewards } from "./overview";
import { Play } from "./play";
import { CommunityHub } from "./community-hub";
import { Territories } from "./territory";
import { Moderation } from "./moderation";
import { ImportPractice } from "./import-practice";
export type Section =
  | "home"
  | "play"
  | "community"
  | "analytics"
  | "rewards"
  | "notifications"
  | "territory"
  | "moderation"
  | "import"
  | "practice";
export default function FullApp({ section, user, role }: {
  section: Section; user: { id: string; name: string; clan: number | null }; role: string;
}) {
  return <>
        {section === "home" ? (
          <Overview name={user.name} />
        ) : section === "analytics" ? (
          <Analytics />
        ) : section === "rewards" ? (
          <Rewards />
        ) : section === "notifications" ? (
          <Notifications />
        ) : section === "play" ? (
          <Play userId={user.id} role={role} />
        ) : section === "community" ? (
          <CommunityHub userId={user.id} />
        ) : section === "territory" ? (
          <Territories userId={user.id} role={role} />
        ) : section === "moderation" ? (
          <Moderation userId={user.id} role={role} />
        ) : (
          <ImportPractice practice={section === "practice"} userId={user.id} />
        )}
  </>;
}
