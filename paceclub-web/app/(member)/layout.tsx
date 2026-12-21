import { redirect } from "next/navigation";
import { loadAccount } from "@/lib/account";
import { SampleModeProvider } from "../components/sample-mode";
import { AppShell } from "../components/app-shell";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const account = await loadAccount();
  if (!account.user || !account.profile?.is_active) redirect("/");
  if (account.error || !account.complete) redirect("/onboarding");
  const { data: role } = await account.supabase.rpc("pc_my_role");
  const ownerEmail = process.env.PACECLUB_SAMPLE_OWNER_EMAIL?.trim().toLowerCase();
  const canPreview = !!ownerEmail && !!account.user.email_confirmed_at &&
    account.user.email?.toLowerCase() === ownerEmail;

  return (
    <AppShell key={account.user.id}
      user={{ id: account.user.id, name: account.profile.display_name, avatarPath: account.profile.avatar_path, clan: account.profile.clan_id }}
      role={typeof role === "string" ? role : "athlete"}
    >
      {canPreview ? (
        <SampleModeProvider key={account.user.id}>{children}</SampleModeProvider>
      ) : children}
    </AppShell>
  );
}
