import { Activity, useLayoutEffect, useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { Screen } from "../../components/ActivityUI";
import { useReducedMotion } from "../../components/Motion";
import { CommunityTabs, TopBar } from "../../components/Navigation";
import { Skeleton } from "../../components/Skeleton";
import { Clubs } from "../play";
import { Community } from "../social";
import { Chat } from "./Chat";
import { s } from "./shared";
import type { CommunityTab } from "./tabs";

export function CommunityHub({ tab, pending = false }: { tab: CommunityTab; pending?: boolean }) {
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  const previous = useRef(tab);
  useLayoutEffect(() => {
    const switched = previous.current !== tab;
    previous.current = tab;
    if (!switched || reduced) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0.55);
    const fade = Animated.timing(opacity, {
      toValue: 1, duration: 140, easing: Easing.out(Easing.quad),
      isInteraction: false, useNativeDriver: true,
    });
    fade.start();
    return () => fade.stop();
  }, [tab, opacity, reduced]);

  // Keep the bar and tabs outside the transition. Hidden tabs retain their
  // scroll position and drafts while their effects and subscriptions pause.
  return (
    <Screen full scroll={false} header={<><TopBar section="community" /><CommunityTabs section={tab} /></>}>
      <Animated.View style={[s.page, { opacity }]}>
        {pending ? (
          <View style={s.inset}>
            <Skeleton kind={tab === "community" ? "feed" : tab === "chat" ? "chats" : "clubs"} />
          </View>
        ) : (
          <>
            <Activity mode={tab === "community" ? "visible" : "hidden"}><Community /></Activity>
            <Activity mode={tab === "chat" ? "visible" : "hidden"}><Chat /></Activity>
            <Activity mode={tab === "clubs" ? "visible" : "hidden"}><Clubs /></Activity>
          </>
        )}
      </Animated.View>
    </Screen>
  );
}
