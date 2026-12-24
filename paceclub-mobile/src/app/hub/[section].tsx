import { useEffect } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useAuth } from "../../providers/AuthProvider";
import { useAccountData } from "../../full/Context";
import { isComplete } from "../../full/onboarding-rules";
import { Button, Feedback, Frame, P } from "../../full/ui";
import { Skeleton } from "../../components/Skeleton";
import { Screen } from "../../components/ActivityUI";
import { TopBar } from "../../components/Navigation";
import {
  Analytics,
  Rewards,
  Notifications,
  History,
} from "../../full/overview";
import { Home } from "../../full/dashboard";
import { Play } from "../../full/play";
import { CommunityHub } from "../../full/community/CommunityHub";
import { activeCommunityTab } from "../../full/community/tabs";
import { Profile } from "../../full/profile";
import { Territory } from "../../full/territory";
import { Moderation } from "../../full/moderation";
import { Safety } from "../../full/safety";
import { watchPush } from "../../full/push";
const screens: Record<string, React.ComponentType> = {
  home: Home,
  play: Play,
  analytics: Analytics,
  rewards: Rewards,
  notifications: Notifications,
  profile: Profile,
  territory: Territory,
  moderation: Moderation,
  safety: Safety,
  history: History,
};
export default function Hub() {
  const { section, tab } = useLocalSearchParams<{ section: string; tab?: string }>(),
    auth = useAuth(),
    account = useAccountData(),
    userId = auth.session?.user.id;
  useEffect(() => {
    if (!userId) return;
    return watchPush(userId, () =>
      router.push({
        pathname: "/hub/[section]",
        params: { section: "notifications" },
      }),
    );
  }, [userId]);
  if (auth.ready && !auth.session) return <Redirect href="/" />;
  const communityTab = activeCommunityTab(section, tab);
  if (communityTab && !account.data && !account.error)
    return <CommunityHub key={userId} tab={communityTab} pending />;
  if (section === "home" && auth.ready && auth.session && !account.data)
    return (
      <Frame title="Your activities">
        {account.error
          ? <P>Couldn’t load your online profile. You can still record and review activities on this phone.</P>
          : <Skeleton kind="profile" label="Loading profile" />}
        <Button onPress={() => router.push("/record")}>Open recorder</Button>
        <Button secondary onPress={() => router.push("/activities")}>Saved activities & uploads</Button>
        {!!account.error && <>
          <Button secondary onPress={account.reload}>Retry connection</Button>
          <Button secondary onPress={() => router.push("/account")}>Account & sign out</Button>
        </>}
      </Frame>
    );
  if (!account.data && !account.error)
    return (
      <Screen full header={<TopBar section={section} />}>
        <Skeleton kind={section === "territory" ? "map" : section === "profile" ? "profile" : "detail"} />
      </Screen>
    );
  if (!account.data)
    return (
      <Frame title="Welcome back.">
        <Feedback state={account} />
        {!!account.error && (
          <>
            <P>
              Check the database migrations and your connection, then retry.
            </P>
            <Button onPress={account.reload}>Retry</Button>
            <Button secondary onPress={() => router.push("/account")}>Account & sign out</Button>
          </>
        )}
      </Frame>
    );
  if (!account.data.profile.is_active)
    return (
      <Frame title="Account inactive.">
        <P>Contact your project administrator.</P>
        <Button secondary onPress={() => router.push("/account")}>Account & sign out</Button>
      </Frame>
    );
  if (!isComplete(account.data.onboarding, account.data.profile.clan_id))
    return <Redirect href="/onboarding" />;
  if (communityTab) return <CommunityHub key={userId} tab={communityTab} />;
  const Page = screens[section] || Home;
  return <Page key={section + auth.session!.user.id} />;
}
