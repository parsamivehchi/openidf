import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Suspense } from "react";
import { StationView } from "@/components/idf/StationView";
import { stationIdOk } from "@/lib/idf/data";
import { pageMeta, pictureQuery } from "@/lib/seo";
import { serverStations } from "@/lib/server-index";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { id } = await params;
  const picture = pictureQuery("station", await searchParams, ["view"], { id });
  const st = (await serverStations())?.find((s) => s.id === id);
  const path = `/station/${encodeURIComponent(id)}`;
  if (!st) {
    return pageMeta({ title: `Station ${id}`, description: `Official ECCC rainfall intensity-duration-frequency curves and tables for station ${id}.`, path, picture });
  }
  return pageMeta({
    title: `${st.name}, ${st.prov} (${st.id})`,
    description: `Official ECCC rainfall intensity-duration-frequency curves and tables for ${st.name}, ${st.prov} (station ${st.id}), with CSV download.`,
    path,
    picture,
  });
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  if (!stationIdOk(id)) notFound();
  // A real 404 only when the station list loaded and does not hold this id. If the list cannot be
  // read, the page still opens and shows the data gap itself.
  const stations = await serverStations();
  if (stations && !stations.some((s) => s.id === id)) notFound();
  return (
    <Suspense
      fallback={
        <div className="oi-page oi-pending">
          <Link className="oi-back" href="/find">
            <ChevronLeft size={14} aria-hidden /> Place
          </Link>
          <h1 className="oi-h1 tnum">Station {id}</h1>
          <p className="oi-aside mt-4" role="status">
            Loading the station file...
          </p>
        </div>
      }
    >
      <StationView id={id} />
    </Suspense>
  );
}
