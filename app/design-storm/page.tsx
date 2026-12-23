import type { Metadata } from "next";
import { connection } from "next/server";
import { pageMeta, pictureQuery } from "@/lib/seo";
import { DesignStormView } from "@/components/idf/DesignStormView";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  return pageMeta({
    title: "Design storm builder",
    description: "Build a Chicago or alternating block design storm from an ECCC station or a Metro Vancouver zone, and export it for EPA SWMM.",
    path: "/design-storm",
    picture: pictureQuery("storm", sp, ["station", "zone", "rp", "scen", "hor", "method", "r", "curve", "dur", "step"]),
  });
}

// No Suspense boundary, as on the station page: React sends a large boundary hidden for a script to
// move into place, so the example would arrive as "Loading...". Without one, Next has to be told the
// page depends on the request's query.
export default async function Page() {
  await connection();
  return <DesignStormView />;
}
