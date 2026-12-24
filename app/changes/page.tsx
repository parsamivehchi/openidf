import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { splitCode, type Release } from "@/lib/changelog";
import { RELEASES } from "@/lib/generated/changelog";
import { BUILD, SOURCE_URL } from "@/lib/suite";

export const metadata: Metadata = pageMeta({
  title: "What's new",
  description: "Version history: what changed on OpenIDF and when, with the build the site is running now.",
  path: "/changes",
});

// Built once from CHANGELOG.md (scripts/build-changelog.mjs); nothing here runs per visit.
export const dynamic = "force-static";

const fmtDate = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const dateLabel = (r: Release) => (r.date ? fmtDate.format(new Date(`${r.date}T00:00:00Z`)) : r.heading);

export default function ChangesPage() {
  return (
    <div className="oi-page oi-read">
      <h1 className="oi-h1">What&apos;s new</h1>
      <p className="oi-lede">
        What changed and when, newest first. The site you are on is build <span className="tnum">{BUILD}</span>. Every change is also in the{" "}
        <a className="oi-link" href={`${SOURCE_URL}/commits/main`} target="_blank" rel="noreferrer">
          commit history
        </a>
        .
      </p>
      {RELEASES.map((r) => (
        <section key={r.heading} id={r.date ?? r.heading.toLowerCase()} className="oi-block" aria-labelledby={`h-${r.heading}`}>
          <h2 id={`h-${r.heading}`} className="oi-block-title">
            {r.date ? <time dateTime={r.date}>{dateLabel(r)}</time> : r.heading}
          </h2>
          <ul className="oi-prose">
            {r.items.map((t, i) => (
              <li key={i}>
                {splitCode(t).map((p, j) => (p.code ? <code key={j} className="tnum">{p.text}</code> : <span key={j}>{p.text}</span>))}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
