import Link from "next/link";
import { BUILD, CODE_LICENCE, ECCC_LICENCE, FUNDING, MORE_APPS, SOURCE_URL, SUITE, VERSION } from "@/lib/suite";

// One quiet footer for the suite: ruled top border, no cards. The same four groups sit under
// Stormwatch: the suite, support, more apps, and the version and licence line.
export function Footer() {
  return (
    <footer className="oi-footer">
      <div className="oi-footer-inner">
        <section aria-labelledby="ft-suite">
          <h2 id="ft-suite">Suite</h2>
          <ul>
            {SUITE.map((a) => (
              <li key={a.id}>
                <a href={a.href}>{a.name}</a>
                <span> {a.about}</span>
              </li>
            ))}
            <li>
              <Link href="/about">About the data</Link>
            </li>
            <li>
              <Link href="/changes">What&apos;s new</Link>
            </li>
          </ul>
        </section>
        <section aria-labelledby="ft-support">
          <h2 id="ft-support">Open source</h2>
          <ul>
            <li>
              <a href={SOURCE_URL} target="_blank" rel="noreferrer">
                Source on GitHub
              </a>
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
        </section>
        <section aria-labelledby="ft-more">
          <h2 id="ft-more">More apps by Parsa</h2>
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
        </section>
        <p className="oi-footer-wide tnum">
          OpenIDF v{VERSION}, build {BUILD}. Code under the {CODE_LICENCE} licence. ECCC data under the{" "}
          <a href={ECCC_LICENCE.url} target="_blank" rel="noreferrer">
            {ECCC_LICENCE.name}
          </a>
          . GHD (2025) curves are cited, not relicensed: see <Link href="/about" className="!inline underline">About</Link>. Not a design value: check with a qualified professional.
        </p>
      </div>
    </footer>
  );
}
