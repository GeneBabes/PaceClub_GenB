import { colors } from "../components/theme";
import { MotionProvider, useReducedMotion } from "../components/Motion";
import { Stack } from "expo-router";
import { FullProvider } from "../full/Context";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "../providers/AuthProvider";
import { RecorderProvider } from "../providers/RecorderProvider";

export default function Layout() {
  return <MotionProvider><AppStack /></MotionProvider>;
}

function AppStack() {
  const reduced = useReducedMotion();
  return (
    <AuthProvider>
      <RecorderProvider>
        <FullProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              animation: reduced ? "none" : "fade",
              animationDuration: 160,
              contentStyle: { backgroundColor: colors.canvas },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="account" />
            <Stack.Screen name="record" />
            <Stack.Screen name="activities" />
            <Stack.Screen name="activity/[id]" />
            <Stack.Screen name="hub/[section]" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="auth/callback" />
          </Stack>
        </FullProvider>
      </RecorderProvider>
    </AuthProvider>
  );
}
