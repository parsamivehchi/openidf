import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Suspense } from "react";
import { FindPlace } from "@/components/idf/FindPlace";

export const metadata: Metadata = pageMeta({
  title: "Find a place",
  description: "Pick a place and see the nearest Environment and Climate Change Canada rainfall IDF stations, NOAA Atlas 14 estimates for places in the United States, and the Metro Vancouver (GHD 2025) zones.",
  path: "/",
});

export default function Page() {
  return (
    <Suspense fallback={<div className="oi-page text-sm text-muted">Loading...</div>}>
      <FindPlace />
    </Suspense>
  );
}
