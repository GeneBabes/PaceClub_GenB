import { ArrowUpRight, Award, Users } from "lucide-react";
import { getClan } from "@/lib/onboarding";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loadAccount } from "@/lib/account";
import AccountPanel from "../../account-panel";
export const dynamic = "force-dynamic";
export const metadata = { title: "Profile" };
export default async function ProfilePage() {
  const account = await loadAccount();
  if (!account.user || !account.profile?.is_active) redirect("/");
  if (account.error || !account.complete) redirect("/onboarding");
  const inventory = await account.supabase
    .from("user_inventory")
    .select("item_id")
    .eq("user_id", account.user.id)
    .eq("equipped", true);
  const clan = getClan(account.profile.clan_id);
  return (
    <div>
      <p className="eyebrow">ACCOUNT</p>
      <h1>My profile</h1>
      <p className="intro">Update how you appear to other PaceClub members.</p>
      <div className="profile-layout">
        <AccountPanel
          profile={account.profile}
          cosmetics={(inventory.data || []).map((i) => i.item_id)}
          signedIn
          profilePage
          email={account.user.email ?? ""}
          initialError=""
        />
        <aside className="card profile-guide">
          {clan && (
            <section>
              <h2><Users size={19} aria-hidden="true" /> My clan</h2>
              <strong>{clan.name}</strong>
              <p>{clan.description}</p>
            </section>
          )}
          <section>
            <h2><Award size={20} aria-hidden="true" /> Rewards</h2>
            <p>Choose a frame or title from the rewards you?ve earned.</p>
            <Link className="secondary-link" href="/rewards">
              View rewards <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
