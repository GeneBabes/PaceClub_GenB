import { colors } from "../components/theme";
import { Stack } from "expo-router";
import { FullProvider } from "../full/Context";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "../providers/AuthProvider";
import { RecorderProvider } from "../providers/RecorderProvider";

export default function Layout() {
  return (
    <AuthProvider>
      <RecorderProvider>
        <FullProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.canvas },
              headerTintColor: colors.ink,
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.canvas },
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="account" options={{ title: "Account" }} />
            <Stack.Screen
              name="record"
              options={{ title: "Record activity" }}
            />
            <Stack.Screen
              name="activities"
              options={{ title: "Saved on this phone" }}
            />
            <Stack.Screen
              name="activity/[id]"
              options={{ title: "Activity summary" }}
            />
            <Stack.Screen
              name="hub/[section]"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="onboarding"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="auth/callback"
              options={{ title: "Signing in" }}
            />
          </Stack>
        </FullProvider>
      </RecorderProvider>
    </AuthProvider>
  );
}
