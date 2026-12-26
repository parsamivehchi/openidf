import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { cache } from "react";
import { Crumbs } from "@/components/Crumbs";
import { JsonLd } from "@/components/JsonLd";
import { StationView } from "@/components/idf/StationView";
import { stationIdOk } from "@/lib/idf/data";
import { pageMeta, pictureQuery } from "@/lib/seo";
import { breadcrumbList, stationDataset } from "@/lib/jsonld";
import { provinceByCode, provincePath } from "@/lib/provinces";
import { serverStation, serverStations } from "@/lib/server-index";
import { nearbyStations, stationDescription, stationTitle } from "@/lib/station-page";
import { titleCase } from "@/lib/share/format";

// The title and the page both need the list; one read and one parse per request.
const loadStations = cache(serverStations);

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { id } = await params;
  const picture = pictureQuery("station", await searchParams, ["view"], { id });
  const stations = await loadStations();
  const st = stations?.find((s) => s.id === id);
  // The list loaded and does not hold this id: the page answers 404, so the tab says so and names no station.
  if (stations && !st) return { title: "Page not found" };
  const path = `/station/${encodeURIComponent(id)}`;
  if (!st) {
    return pageMeta({ title: `Station ${id}`, description: `Official ECCC rainfall intensity-duration-frequency curves and tables for station ${id}.`, path, picture });
  }
  return pageMeta({ ...stationTitle(st), description: stationDescription(st), path, picture });
}

/** Links to the stations around this one, in the server HTML. */
function Nearby({ stations }: { stations: { id: string; name: string; prov: string }[] }) {
  if (stations.length === 0) return null;
  return (
    <section aria-labelledby="nearby" className="oi-block">
      <h2 id="nearby" className="oi-block-title">
        Nearby stations
      </h2>
      <div className="oi-chip-row !mt-0">
        {stations.map((s) => (
          <Link key={s.id} className="oi-chip" href={`/station/${encodeURIComponent(s.id)}`} prefetch={false}>
            {titleCase(s.name)}, {s.prov}
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  if (!stationIdOk(id)) notFound();
  // Both are awaited here, and StationView has no Suspense boundary around it: React sends a large
  // boundary hidden after <main> for a script to move in, so the tables would not show without scripts.
  // A real 404 only when the station list loaded and does not hold this id. If the list cannot be
  // read, the page still opens and shows the data gap itself.
  const [stations, initial] = await Promise.all([loadStations(), serverStation(id)]);
  if (stations && !stations.some((s) => s.id === id)) notFound();
  const st = stations?.find((s) => s.id === id);
  const known = st ?? initial?.station;
  const name = known ? titleCase(known.name) : undefined;
  const province = known ? provinceByCode(known.prov) : undefined;
  const trail = [
    { name: "OpenIDF", path: "/" },
    { name: "Stations", path: "/stations" },
    ...(province ? [{ name: province.name, path: provincePath(province.code) }] : []),
    { name: name ?? `Station ${id}`, path: `/station/${encodeURIComponent(id)}` },
  ];
  const crumbs = <Crumbs trail={trail} />;
  const after = stations ? <Nearby stations={nearbyStations(stations, id)} /> : null;
  return (
    <>
      <JsonLd data={breadcrumbList(trail)} />
      {initial && <JsonLd data={stationDataset(initial.station, initial.meta)} />}
      <StationView id={id} name={name} initial={initial} crumbs={crumbs} after={after} />
    </>
  );
}
