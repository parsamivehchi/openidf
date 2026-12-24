import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Suspense } from "react";
import { FindPlace } from "@/components/idf/FindPlace";
import { PageHead } from "@/components/ui";
import { PLACE_HINT } from "@/lib/idf/map-points";

export const metadata: Metadata = pageMeta({
  title: "Find a place",
  description: "Pick a place and see the nearest Environment and Climate Change Canada rainfall IDF stations, NOAA Atlas 14 estimates for places in the United States, and the Metro Vancouver (GHD 2025) zones.",
  path: "/find",
});

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="oi-page oi-pending">
          <PageHead title="Place" lede="Search a station, or click the map." />
          <p className="oi-aside mt-4">{PLACE_HINT}</p>
          <p className="sr-only" role="status">
            Loading...
          </p>
        </div>
      }
    >
      <FindPlace />
    </Suspense>
  );
}
