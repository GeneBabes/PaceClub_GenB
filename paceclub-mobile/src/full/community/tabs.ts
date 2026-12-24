export const communityTabs = [
  ["community", "Feed", "feed"],
  ["chat", "Messages", "chat"],
  ["clubs", "Clubs", "community"],
] as const;
export type CommunityTab = typeof communityTabs[number][0];

export function isCommunityTab(tab?: string): tab is CommunityTab {
  return communityTabs.some(([id]) => id === tab);
}

// Keep old /hub/chat and /hub/clubs links working. Changing only the
// search parameters leaves the same screen and navigation stack in place.
export function activeCommunityTab(section: string, tab?: string) {
  if (!isCommunityTab(section)) return;
  return isCommunityTab(tab) ? tab : section;
}

export function communityParams(tab: CommunityTab, target?: { member: string } | { club: string }) {
  return {
    tab,
    member: tab === "chat" && target && "member" in target ? target.member : undefined,
    club: tab === "chat" && target && "club" in target ? target.club : undefined,
  };
}
