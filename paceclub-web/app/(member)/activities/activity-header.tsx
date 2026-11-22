import Link from "next/link";
export default function ActivityHeader() {
  return (
    <header className="app-header">
      <Link className="brand" href="/home">
        PACECLUB<span className="brand-dot">●</span>
      </Link>
      <nav aria-label="Main navigation">
        <Link href="/home">Home</Link>
        <Link href="/activities" aria-current="page">
          Activities
        </Link>
        <Link href="/profile">Profile</Link>
      </nav>
    </header>
  );
}
