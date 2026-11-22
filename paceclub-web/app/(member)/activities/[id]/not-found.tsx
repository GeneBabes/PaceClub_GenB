import Link from "next/link";
export default function MissingActivity() {
  return (
    <div>
      <h1>Activity not found.</h1>
      <p>This activity is not available in your account.</p>
      <Link className="text-link" href="/activities">
        Back to your activities
      </Link>
    </div>
  );
}
