import type { Metadata } from "next";
import { pageMeta, pictureQuery } from "@/lib/seo";
import { Suspense } from "react";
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

export default function Page() {
  return (
    <Suspense fallback={<div className="oi-page text-sm text-muted">Loading...</div>}>
      <DesignStormView />
    </Suspense>
  );
}
