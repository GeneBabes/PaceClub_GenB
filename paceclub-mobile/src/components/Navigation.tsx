import { useState, type ComponentProps } from "react";
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useCanGoBack } from "expo-router";
import { useAccountData } from "../full/Context";
import { CLANS } from "../full/onboarding-rules";
import { Screen, ui } from "./ActivityUI";
import { useReducedMotion } from "./Motion";
import { communityParams, communityTabs, isCommunityTab, type CommunityTab } from "../full/community/tabs";
import { Backdrop, Brand, colors, useTheme } from "./theme";
import { Icon, type IconName } from "./Icon";

const groups = [
  { title: "Activities", links: [
    ["home", "Home", "home"],
    ["record", "Record activity", "record"],
    ["activities", "Saved & uploads", "phone"],
    ["history", "Online history", "clock"],
    ["territory", "Territory", "pin"],
  ] },
  { title: "Connect", links: [
    ["community", "Community", "community"],
    ["play", "Play", "trophy"],
    ["rewards", "Rewards", "gift"],
  ] },
  { title: "Your space", links: [
    ["notifications", "Notifications", "notifications"],
    ["safety", "Check-ins", "shield"],
    ["analytics", "Analytics", "analytics"],
    ["moderation", "Moderation", "shield"],
  ] },
] as const;

function goTo(section: string) {
  router.replace({ pathname: "/hub/[section]", params: { section } });
}

export function CommunityTabs({ section }: { section: CommunityTab }) {
  const { primary } = useTheme();
  return (
    <View style={styles.tabs}>
      {communityTabs.map(([id, label, icon]) => {
        const selected = id === section;
        return (
          <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected }}
            onPress={() => {
              if (selected) return;
              Keyboard.dismiss();
              router.setParams(communityParams(id));
            }}
            style={({ pressed }) => [
              styles.tab, selected && { borderBottomColor: primary }, pressed && ui.pressed,
            ]}>
            <Icon name={icon} size={17} color={selected ? primary : colors.muted} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tabLabel, selected && { color: primary }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type ActivitySection = "record" | "activities" | "summary";
export function ActivityScreen({ section, ...props }: {
  section: ActivitySection;
} & Omit<ComponentProps<typeof Screen>, "full" | "header">) {
  return <Screen {...props} full header={<TopBar section={section} />} />;
}

function RoundButton({ label, icon, onPress }: {
  label: string; icon: IconName; onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.round, ui.secondary, pressed && ui.pressed]}>
      <Icon name={icon} />
    </Pressable>
  );
}

export function TopBar({ section }: { section?: string }) {
  const [open, setOpen] = useState(false);
  const canGoBack = useCanGoBack();
  const reduced = useReducedMotion();
  const { data } = useAccountData();
  const { primary } = useTheme();
  if (!section || section === "account" || (data && !data.profile.is_active)) {
    return (
      <View style={styles.bar}>
        {section && canGoBack && <RoundButton label="Back" icon="back" onPress={() => router.back()} />}
        <Brand />
      </View>
    );
  }
  const profile = data?.profile;
  const name = profile?.display_name.trim() || "Your account";
  const initials = name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase();
  const clan = CLANS.find(c => c.id === profile?.clan_id);
  const active = isCommunityTab(section) ? "community" : section;
  const title = groups.flatMap(g => [...g.links]).find(([id]) => id === active)?.[1]
    ?? (section === "profile" ? "Profile" : section === "summary" ? "Activity summary" : "Home");
  const close = () => setOpen(false);
  function select(id: string) {
    close();
    if (active === id) return;
    if (id === "record") router.navigate("/record");
    else if (id === "activities") router.navigate("/activities");
    else if (id === "profile" && !profile) router.push("/account");
    else goTo(id);
  }
  const avatar = (
    <View style={[styles.round, { backgroundColor: primary }]}>
      <Text adjustsFontSizeToFit numberOfLines={1} style={ui.buttonText}>{initials}</Text>
    </View>
  );
  return (
    <View style={styles.bar}>
      <RoundButton label="Open navigation" icon="menu" onPress={() => setOpen(true)} />
      {canGoBack && section !== "record" && section !== "activities" &&
        <RoundButton label="Back" icon="back" onPress={() => router.back()} />}
      <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={[ui.label, styles.location]}>{title}</Text>
      {profile && <RoundButton label="Notifications" icon="notifications"
        onPress={() => { if (section !== "notifications") router.push("/hub/notifications"); }} />}
      <Pressable accessibilityLabel="Your profile" accessibilityRole="button"
        onPress={() => { if (section !== "profile") router.push(profile ? "/hub/profile" : "/account"); }}>
        {profile ? avatar : <View style={styles.round}><Icon name="profile" /></View>}
      </Pressable>
      <Modal transparent visible={open} onRequestClose={close} animationType={reduced ? "none" : "fade"}>
        <View style={styles.scrim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} />
          <SafeAreaView style={styles.drawer} accessibilityViewIsModal>
            <Backdrop />
            <ScrollView contentContainerStyle={styles.menu}>
              <View style={ui.between}>
                <Brand />
                <RoundButton label="Close navigation" icon="close" onPress={close} />
              </View>
              {groups.map(group => (
                <View key={group.title} style={styles.group}>
                  <Text style={[ui.eyebrow, styles.groupLabel]}>{group.title.toUpperCase()}</Text>
                  {group.links.map(([id, label, icon]) => {
                    if (id === "moderation" && !["admin", "moderator"].includes(data?.role ?? "")) return null;
                    const selected = id === active;
                    return (
                      <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected }}
                        onPress={() => select(id)}
                        style={({ pressed }) => [styles.item, selected && styles.selected, pressed && ui.pressed]}>
                        <Icon name={icon} color={selected ? colors.dark : colors.ink} />
                        <Text style={[ui.label, styles.flex, selected && { color: colors.dark }]}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
              <Pressable style={styles.profile} accessibilityRole="button"
                accessibilityLabel={name + ", profile"} onPress={() => select("profile")}>
                {avatar}
                <View style={styles.flex}>
                  <Text numberOfLines={1} style={ui.label}>{name}</Text>
                  <Text style={ui.caption}>{clan?.name ?? "Your profile"}</Text>
                </View>
                <Icon name="chevron" size={17} />
              </Pressable>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 64, width: "100%", maxWidth: 720, alignSelf: "center", flexDirection: "row",
    alignItems: "center", paddingHorizontal: 18, gap: 10,
  },
  round: {
    width: 44, height: 44, borderRadius: 22, justifyContent: "center", alignItems: "center",
    borderWidth: 1, borderColor: colors.border, paddingHorizontal: 3,
  },
  location: { flex: 1, fontSize: 16, letterSpacing: -0.3 },
  scrim: { flex: 1, backgroundColor: "#0e0310ac" },
  drawer: {
    width: "88%", maxWidth: 350, flex: 1, overflow: "hidden", backgroundColor: "#21111f",
    borderColor: colors.border, borderRightWidth: 1, borderTopRightRadius: 24, borderBottomRightRadius: 24,
  },
  menu: { padding: 18, gap: 24 },
  group: { gap: 6 },
  groupLabel: { marginBottom: 4, marginLeft: 12, color: colors.muted },
  item: {
    flexDirection: "row", gap: 14, alignItems: "center", paddingHorizontal: 14,
    paddingVertical: 12, minHeight: 46, borderRadius: 13, backgroundColor: "#ffffff09",
  },
  flex: { flex: 1 },
  selected: { backgroundColor: colors.ink },
  profile: {
    flexDirection: "row", alignItems: "center", gap: 12, borderTopColor: colors.border,
    borderTopWidth: 1, paddingTop: 16,
  },
  tabs: {
    flexDirection: "row", width: "100%", maxWidth: 720, alignSelf: "center",
    borderBottomWidth: 1, borderColor: colors.border, paddingHorizontal: 10,
  },
  tab: {
    flexGrow: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    paddingHorizontal: 4, minHeight: 46, gap: 6, borderBottomWidth: 3, borderBottomColor: "transparent",
  },
  tabLabel: { fontSize: 13, color: colors.muted, fontWeight: "700", flexShrink: 1 },
});
