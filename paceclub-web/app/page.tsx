import Link from "next/link";
import { Brand } from "./components/brand";
import { redirect } from "next/navigation";
import { loadAccount } from "@/lib/account";
import AccountPanel from "./account-panel";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string }>;
}) {
  const account = await loadAccount();
  const query = await searchParams;
  if (account.profile?.is_active && !account.error) {
    if (account.complete) redirect("/home");
    if (account.progress.revision > 0 || account.progress.step === "tutorial")
      redirect("/onboarding");
  }
  return (
    <main className="auth-page">
      <header className="auth-header"><Brand href="/" /><span>Movement feels better together.</span></header>
      <div className="auth-grid"><div className="auth-copy">
      <p className="eyebrow">A LITTLE MOVEMENT. A LITTLE MORE YOU.</p>
      <h1>
        Your pace.
        <br />
        Your community.
      </h1>
      <p className="intro">Sign in, find your clan, and make it yours.</p>
      <div className="auth-principles"><span>Move at your pace</span><span>Find your people</span><span>Celebrate progress</span></div>
      </div><div>
      <AccountPanel
        profile={account.profile}
        signedIn={!!account.user}
        email={account.user?.email ?? ""}
        continueHref={
          account.profile?.is_active && !account.error ? "/onboarding" : null
        }
        initialError={
          account.error ||
          (query.auth_error
            ? "Sign-in could not finish. Try again and check your redirect URLs."
            : "")
        }
      />
      {account.error && (
        <Link className="text-link" href="/">
          Retry loading your account
        </Link>
      )}
      </div></div><footer className="auth-footer">Virtus · Sapientia · Constantia · Libertas</footer>
    </main>
  );
}
