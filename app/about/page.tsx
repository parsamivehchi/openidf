import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { Block } from "@/components/ui";
import { DataMeta } from "@/components/idf/DataMeta";
import { GHD_CITATION } from "@/lib/ghd/ghd-idf";
import { CHOW, KEIFER_CHU } from "@/lib/design-storm/references";
import { BUILD, CODE_LICENCE, ECCC_LICENCE, NOT_DESIGN_VALUE, SOURCE_URL, VERSION, stormwatchIdfUrl } from "@/lib/suite";

export const metadata: Metadata = pageMeta({
  title: "About the data",
  description: "Where OpenIDF's numbers come from, the licences, how they are shown, what they cannot tell you, and how to cite them.",
  path: "/about",
});

export default function Page() {
  return (
    <div className="oi-page">
      <h1 className="oi-h1">About the data</h1>
      <p className="oi-lede">OpenIDF shows rainfall intensity-duration-frequency (IDF) curves from two public sources, side by side, and does not change their numbers.</p>
      <p className="oi-notdesign">{NOT_DESIGN_VALUE}</p>

      <Block id="sources" title="Sources">
        <div className="oi-prose">
          <p>
            <strong>ECCC stations.</strong> Environment and Climate Change Canada&apos;s Engineering Climate Datasets: short duration rainfall IDF files. OpenIDF does not keep a copy. It reads the files that <a className="oi-link" href={stormwatchIdfUrl()}>Stormwatch</a> publishes from ECCC&apos;s archive, at the same address as Stormwatch, so the two apps always agree.
          </p>
          <p>
            <strong>Metro Vancouver zones.</strong> {GHD_CITATION} The dimensionless IDF quantiles and the 24, 48 and 72 hour climate multipliers are copied from the report (the data files name the PDF pages). OpenIDF found no public address for the report on 2026-12-02, so none is linked here. For durations up to 24 hours OpenIDF applies the 24 hour multiplier. That rule is OpenIDF&apos;s own: the data files do not state it. Depth is the quantile times the zone&apos;s mean annual maximum for that duration; intensity is that depth divided by the duration in hours.
          </p>
        </div>
        <div className="mt-4">
          <DataMeta />
        </div>
      </Block>

      <Block id="licences" title="Licences">
        <div className="oi-prose">
          <ul>
            <li>
              Code: {CODE_LICENCE} licence. <a className="oi-link" href={SOURCE_URL} target="_blank" rel="noreferrer">Source on GitHub</a>.
            </li>
            <li>
              ECCC data: <a className="oi-link" href={ECCC_LICENCE.url} target="_blank" rel="noreferrer">{ECCC_LICENCE.name}</a>. It requires the attribution given under &quot;How to cite&quot;.
            </li>
            <li>GHD (2025) curves: no licence for the numbers is stated with the data this app uses, so OpenIDF cites the report and does not claim a licence for them. Cite it whenever you use them.</li>
          </ul>
        </div>
      </Block>

      <Block id="methods" title="How the numbers are shown">
        <div className="oi-prose">
          <ul>
            <li>Values are shown as published, to the digits the source gives. Nothing is refitted, smoothed or filled in.</li>
            <li>A value the source does not publish is shown as n/a (or left empty in a CSV). It is never shown as zero.</li>
            <li>If a data file does not load, or does not match the shape OpenIDF expects, the page says so and shows no numbers in its place.</li>
            <li>In a comparison, durations and return periods are matched by their values. The ratio is the GHD value divided by the ECCC value, and is left empty when either is missing.</li>
            <li>Every address holds the state of the page, so a link reopens the same place, station, zone and choices. Nothing is stored about you except your theme choice, in this browser.</li>
          </ul>
        </div>
      </Block>

      <Block id="storms" title="Design storms: what is and is not offered">
        <div className="oi-prose">
          <ul>
            <li>
              Offered: the Chicago storm (Keifer and Chu, 1957) and the alternating block storm (Chow, Maidment and Mays, 1988), both built only from the depths a source publishes, with the total checked against the IDF depth for the duration.
            </li>
            <li>
              Not offered: the NRCS (SCS) Type IA and Type II 24 hour distributions. Their tables of cumulative rain against time must be copied from the agency&apos;s own publication. On 2026-12-02 the NRCS National Engineering Handbook Part 630, Chapter 4 (https://directives.nrcs.usda.gov/sites/default/files2/1712930592/29495.pdf) was fetched and read. Chapter 4 holds a table of duration ratios for Type II (Figure 4-31), which is not the time distribution, and nothing for Type IA. The NRCS Part 630 Chapter 16 and Subpart G were also read and hold no such table. NRCS Technical Release 55 (Urban Hydrology for Small Watersheds, June 1986) was not used as a source: the only copies reachable were third-party scans. So the methods are left out rather than typed from memory.
            </li>
            <li>Not offered: the AES (Hogg, 1980) distributions. A search found no published copy of the tables to fetch.</li>
          </ul>
        </div>
      </Block>

      <Block id="limits" title="What it cannot tell you">
        <div className="oi-prose">
          <ul>
            <li>It is not a design value. Check every number with a qualified professional before using it for a design.</li>
            <li>ECCC station coordinates are given to the whole minute, so distances are good to about 1 to 2 km. A station far from your place may not describe its rain.</li>
            <li>Short records rest on few values at long return periods. The station page shows the years of record behind each duration.</li>
            <li>The GHD zone boundaries are in the report&apos;s maps, not in the data, so OpenIDF cannot say which zone a place is in.</li>
            <li>ECCC and GHD use different records, methods and periods. A ratio far from 1 is a prompt to read both sources, not a verdict on either.</li>
          </ul>
        </div>
      </Block>

      <Block id="cite" title="How to cite">
        <div className="oi-prose">
          <p>Name the source of the numbers you use, and this tool if it helped you find them:</p>
          <ul>
            <li>Environment and Climate Change Canada. Engineering Climate Datasets, short duration rainfall IDF data (see the version and release date above). Contains information licensed under the Open Government Licence - Canada.</li>
            <li>{GHD_CITATION}</li>
            <li>
              {KEIFER_CHU.full}{" "}
              <a className="oi-link" href={KEIFER_CHU.url} target="_blank" rel="noreferrer">
                {KEIFER_CHU.url}
              </a>
            </li>
            <li>{CHOW.full}</li>
            <li className="tnum">
              OpenIDF v{VERSION} (build {BUILD}), https://mivehchi.app/openidf. Source code: {SOURCE_URL}.
            </li>
          </ul>
          <p>
            Every CSV download carries these lines in its header. For storms and live rain, open <a className="oi-link" href={stormwatchIdfUrl()}>Stormwatch</a>. To start, <Link className="oi-link" href="/">find a place</Link>.
          </p>
        </div>
      </Block>
    </div>
  );
}
