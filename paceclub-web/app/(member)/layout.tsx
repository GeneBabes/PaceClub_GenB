import { redirect } from "next/navigation";
import { loadAccount } from "@/lib/account";
import { AppShell } from "../components/app-shell";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const account = await loadAccount();
  if (!account.user || !account.profile?.is_active) redirect("/");
  if (account.error || !account.complete) redirect("/onboarding");
  const { data: role } = await account.supabase.rpc("pc_my_role");
  return <AppShell user={{ id: account.user.id, name: account.profile.display_name, clan: account.profile.clan_id }} role={typeof role === "string" ? role : "athlete"}>{children}</AppShell>;
}
