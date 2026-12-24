import Link from "next/link";
import { BUILD, CODE_LICENCE, ECCC_LICENCE, FUNDING, MORE_APPS, NOT_DESIGN_VALUE, SOURCE_URL, SUITE, VERSION } from "@/lib/suite";

// One quiet footer for the suite: one row of links, then the version and licence line in full.
export function Footer() {
  const stormwatch = SUITE.find((a) => a.id === "stormwatch");
  return (
    <footer className="oi-footer">
      <div className="oi-footer-inner">
        <ul aria-label="More about OpenIDF">
          <li>
            <Link href="/stations" prefetch={false}>
              Stations by province
            </Link>
          </li>
          <li>
            <Link href="/about">About the data</Link>
          </li>
          <li>
            <Link href="/changes">What&apos;s new</Link>
          </li>
          <li>
            <a href={SOURCE_URL} target="_blank" rel="noreferrer">
              Source on GitHub
            </a>
          </li>
          {stormwatch && (
            <li>
              <a href={stormwatch.href}>{stormwatch.name}</a>
            </li>
          )}
          {/* One link in the row; its list opens on a line of its own under it, as in Stormwatch. */}
          <li className="contents">
            <details className="contents">
              <summary className="oi-more">More apps</summary>
              <ul aria-label="More apps by Parsa" className="order-last w-full">
                {MORE_APPS.map((a) => (
                  <li key={a.url}>
                    <a href={a.url} target="_blank" rel="noreferrer">
                      {a.name} <span className="ml-1 font-normal text-muted">{a.kind}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          </li>
          {FUNDING.enabled && (
            <>
              <li>
                <a href={FUNDING.coffee.url} target="_blank" rel="noreferrer">
                  {FUNDING.coffee.label}
                </a>
              </li>
              <li>
                <a href={FUNDING.sponsor.url} target="_blank" rel="noreferrer">
                  {FUNDING.sponsor.label}
                </a>
              </li>
            </>
          )}
        </ul>
        <p className="tnum">
          OpenIDF v{VERSION}, build {BUILD}. Code under the {CODE_LICENCE} licence. ECCC data under the{" "}
          <a href={ECCC_LICENCE.url} target="_blank" rel="noreferrer">
            {ECCC_LICENCE.name}
          </a>
          . GHD (2025) curves are cited, not relicensed: see{" "}
          <Link href="/about">
            About
          </Link>
          . {NOT_DESIGN_VALUE}
        </p>
      </div>
    </footer>
  );
}
