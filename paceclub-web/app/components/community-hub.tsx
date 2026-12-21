"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MessageCircle, Newspaper, UsersRound } from "lucide-react";
import { Clubs } from "./play";
import { Chat, Community } from "./social";

const views = [
  { id: "feed", title: "Feed", icon: Newspaper, content: Community },
  { id: "clubs", title: "Clubs", icon: UsersRound, content: Clubs },
  { id: "messages", title: "Messages", icon: MessageCircle, content: Chat },
];

export function CommunityHub({ userId }: { userId: string }) {
  const tab = useSearchParams().get("tab");
  const active = views.find(view => view.id === tab) ?? views[0];
  const Content = active.content;

  return (
    <>
      <nav className="community-nav" aria-label="Community">
        {views.map(({ id, title, icon: Icon }) => (
          <Link
            key={id}
            href={id === "feed" ? "/community" : "/community?tab=" + id}
            aria-current={active.id === id ? "page" : undefined}
          >
            <Icon size={17} aria-hidden="true" />
            {title}
          </Link>
        ))}
      </nav>
      <div key={active.id} className="community-entry">
        <Content userId={userId} />
      </div>
    </>
  );
}
