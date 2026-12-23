// Every province and territory with ECCC IDF stations, each linking to its own list. Server rendered.
import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { Crumbs } from "@/components/Crumbs";
import { JsonLd } from "@/components/JsonLd";
import { StationListGap } from "@/components/StationListGap";
import { PageHead } from "@/components/ui";
import { breadcrumbList } from "@/lib/jsonld";
import { PROVINCES, provincePath, stationsIn } from "@/lib/provinces";
import { pageMeta } from "@/lib/seo";
import { serverStations } from "@/lib/server-index";

// Read per request, like the sitemap: the list is Stormwatch's file.
export const dynamic = "force-dynamic";

const loadStations = cache(serverStations);
const TRAIL = [
  { name: "OpenIDF", path: "/" },
  { name: "Stations", path: "/stations" },
];

export async function generateMetadata(): Promise<Metadata> {
  const meta = pageMeta({
    title: "IDF stations by province",
    description: "Every Environment and Climate Change Canada rainfall IDF station, listed by province and territory, with its curves and tables.",
    path: "/stations",
  });
  // A page with no list is not one to index.
  return (await loadStations()) ? meta : { ...meta, robots: { index: false, follow: true } };
}

export default async function Page() {
  const stations = await loadStations();
  return (
    <div className="oi-page">
      <JsonLd data={breadcrumbList(TRAIL)} />
      <Crumbs trail={TRAIL} />
      <PageHead title="IDF stations by province" lede={stations ? `${stations.length} Environment and Climate Change Canada stations with published rainfall IDF curves.` : undefined} />
      {stations ? (
        <ul className="oi-station-list oi-block">
          {PROVINCES.map((p) => (
            <li key={p.code}>
              <Link href={provincePath(p.code)} prefetch={false}>
                <span>{p.name}</span>
                <span className="tnum">{stationsIn(stations, p.code).length} stations</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <StationListGap path="/stations" />
      )}
      <div className="oi-chip-row">
        <Link className="oi-chip" href="/find">
          Find the station nearest a place
        </Link>
      </div>
    </div>
  );
}
