import Link from "next/link";

export function Brand({ href = "/home" }: { href?: string }) {
  return (
    <Link className="pc-brand" href={href} aria-label="PaceClub home">
      <svg viewBox="0 0 36 32" fill="none" aria-hidden="true">
        <path d="M18 5h13M10 16h16M4 27h13" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <span>PaceClub<span className="brand-period">.</span></span>
    </Link>
  );
}
