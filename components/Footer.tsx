import Link from "next/link";
import { Details } from "@/components/Disclosure";
import { BUILD, CODE_LICENCE, ECCC_LICENCE, FUNDING, MORE_APPS, NOT_DESIGN_VALUE, SOURCE_URL, SUITE, VERSION } from "@/lib/suite";

// One quiet footer for the suite: ruled top border, no cards. One row of links, the other apps
// one tap away, and the version and licence line in full.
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
        <Details summary="More apps by Parsa">
          <ul>
            {MORE_APPS.map((a) => (
              <li key={a.url}>
                <a href={a.url} target="_blank" rel="noreferrer">
                  {a.name}
                </a>
                <span> {a.kind}</span>
              </li>
            ))}
          </ul>
        </Details>
        <p className="tnum">
          OpenIDF v{VERSION}, build {BUILD}. Code under the {CODE_LICENCE} licence. ECCC data under the{" "}
          <a href={ECCC_LICENCE.url} target="_blank" rel="noreferrer">
            {ECCC_LICENCE.name}
          </a>
          . GHD (2025) curves are cited, not relicensed: see{" "}
          <Link href="/about" className="!inline underline">
            About
          </Link>
          . {NOT_DESIGN_VALUE}
        </p>
      </div>
    </footer>
  );
}
