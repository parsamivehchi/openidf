import Link from "next/link";

export default function NotFound() {
  return (
    <div className="oi-page">
      <h1 className="oi-h1">That page does not exist</h1>
      <p className="oi-lede">
        Try <Link href="/" className="oi-link">finding a place</Link> or the <Link href="/metro-vancouver" className="oi-link">Metro Vancouver curves</Link>.
      </p>
    </div>
  );
}
