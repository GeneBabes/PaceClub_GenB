import { Redirect } from "expo-router";
import AccountScreen from "../../App";
import { useAuth } from "../providers/AuthProvider";
import { useRecorder } from "../providers/RecorderProvider";
import { Screen } from "../components/ActivityUI";
import { Skeleton } from "../components/Skeleton";
export default function Index() {
  const { session, ready } = useAuth();
  const recorder = useRecorder();
  if (!ready || (session && !recorder.ready && !recorder.fatal))
    return <Screen full recorder><Skeleton kind="profile" /><Skeleton kind="record" /></Screen>;
  if (session) {
    if (recorder.activity || recorder.fatal) return <Redirect href="/record" />;
    return <Redirect href="/hub/home" />;
  }
  return <AccountScreen />;
}
