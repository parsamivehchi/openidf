import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

const LINKS = [
  { href: "/find", label: "Find a place" },
  { href: "/metro-vancouver", label: "Metro Vancouver" },
  { href: "/compare", label: "Compare" },
  { href: "/design-storm", label: "Design storm" },
];

export default function NotFound() {
  return (
    <div className="oi-page">
      <p className="tnum text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Error 404</p>
      <h1 className="oi-h1 mt-1">Page not found</h1>
      <p className="oi-lede">The link is wrong, or the page moved.</p>
      <p className="mt-4">
        <Link href="/" className="oi-btn oi-btn-primary">
          Back to OpenIDF
        </Link>
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="oi-btn">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
