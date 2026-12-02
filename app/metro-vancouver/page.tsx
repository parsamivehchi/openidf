import type { Metadata } from "next";
import { pageMeta, pictureQuery } from "@/lib/seo";
import { Suspense } from "react";
import { MetroView } from "@/components/idf/MetroView";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  return pageMeta({
    title: "Metro Vancouver IDF curves",
    description: "The 2025 GHD Metro Vancouver rainfall IDF curves for the six zones: depth and intensity by duration and return period, with climate-adjusted values and a CSV download.",
    path: "/metro-vancouver",
    picture: pictureQuery("metro", sp, ["zone", "metric", "rp", "scen", "hor"]),
  });
}

export default function Page() {
  return (
    <Suspense fallback={<div className="oi-page text-sm text-muted">Loading...</div>}>
      <MetroView />
    </Suspense>
  );
}
