// The ECCC IDF stations of one province or territory, each a link to its page. Server rendered.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Crumbs } from "@/components/Crumbs";
import { JsonLd } from "@/components/JsonLd";
import { StationListGap } from "@/components/StationListGap";
import { PageHead } from "@/components/ui";
import { breadcrumbList } from "@/lib/jsonld";
import { provinceBySlug, provincePath, stationsIn } from "@/lib/provinces";
import { pageMeta } from "@/lib/seo";
import { serverStations } from "@/lib/server-index";
import { titleCase } from "@/lib/share/format";

export const dynamic = "force-dynamic";

const loadStations = cache(serverStations);

type Props = { params: Promise<{ prov: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const province = provinceBySlug((await params).prov);
  if (!province) return {};
  const meta = pageMeta({
    title: `IDF stations in ${province.name}`,
    description: `Environment and Climate Change Canada rainfall IDF stations in ${province.name}, each with its intensity and depth tables, curves and CSV download.`,
    path: provincePath(province.code),
  });
  return (await loadStations()) ? meta : { ...meta, robots: { index: false, follow: true } };
}

export default async function Page({ params }: Props) {
  const province = provinceBySlug((await params).prov);
  if (!province) notFound();
  const all = await loadStations();
  const stations = all ? stationsIn(all, province.code) : null;
  const trail = [
    { name: "OpenIDF", path: "/" },
    { name: "Stations", path: "/stations" },
    { name: province.name, path: provincePath(province.code) },
  ];
  return (
    <div className="oi-page">
      <JsonLd data={breadcrumbList(trail)} />
      <Crumbs trail={trail} />
      <PageHead title={`IDF stations in ${province.name}`} lede={stations ? `${stations.length} Environment and Climate Change Canada stations, by name, with the years each record covers.` : undefined} />
      {stations ? (
        <div className="oi-block">
          <div className="oi-scroll oi-list">
            <table className="oi-table tnum">
              <caption className="sr-only">ECCC IDF stations in {province.name}, by name</caption>
              <thead>
                <tr>
                  <th scope="col">Station</th>
                  <th scope="col" className="oi-wide">
                    ID
                  </th>
                  <th scope="col">Record</th>
                  <th scope="col" className="oi-wide">
                    Years of record
                  </th>
                </tr>
              </thead>
              <tbody>
                {stations.map((s) => (
                  <tr key={s.id}>
                    <th scope="row">
                      <Link className="oi-link" href={`/station/${encodeURIComponent(s.id)}`} prefetch={false}>
                        {titleCase(s.name)}
                      </Link>
                      <span className="oi-narrow">{s.id}</span>
                    </th>
                    <td className="oi-wide oi-id">{s.id}</td>
                    <td>{s.firstYear !== null && s.lastYear !== null ? `${s.firstYear} to ${s.lastYear}` : "n/a"}</td>
                    <td className="oi-wide">{s.nYears ?? "n/a"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <StationListGap path={provincePath(province.code)} />
      )}
    </div>
  );
}
