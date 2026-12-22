import { Redirect } from "expo-router";
import AccountScreen from "../../App";
import { useAuth } from "../providers/AuthProvider";
import { useRecorder } from "../providers/RecorderProvider";
import { Screen, ui } from "../components/ActivityUI";
import { Text } from "react-native";
export default function Index() {
  const { session, ready } = useAuth();
  const recorder = useRecorder();
  if (ready && session) {
    if (!recorder.ready && !recorder.fatal)
      return <Screen full><Text style={ui.text}>Loading saved activities…</Text></Screen>;
    if (recorder.activity || recorder.fatal) return <Redirect href="/record" />;
    return <Redirect href="/hub/home" />;
  }
  return <AccountScreen />;
}
