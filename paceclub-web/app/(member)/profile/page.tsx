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
  return (
    <div>
      <p className="eyebrow">YOUR CORNER OF PACECLUB</p>
      <h1>Make it yours.</h1>
      <p className="intro">Your profile, your clan, your pace.</p>
      <div className="profile-layout"><AccountPanel
        profile={account.profile}
        cosmetics={(inventory.data || []).map((i) => i.item_id)}
        signedIn
        email={account.user.email ?? ""}
        initialError=""
      /><section className="card profile-guide"><p className="eyebrow">YOUR OWN CORNER</p><h2>A little more you.</h2><p>Your name and profile picture help your community recognize you. Your GPS route stays private.</p><p>Make PaceClub yours with the cosmetics you earn along the way.</p><Link className="secondary-link" href="/rewards">Explore your rewards →</Link></section></div>
    </div>
  );
}
