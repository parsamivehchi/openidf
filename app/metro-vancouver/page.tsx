import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Suspense } from "react";
import { MetroView } from "@/components/idf/MetroView";

export const metadata: Metadata = pageMeta({
  title: "Metro Vancouver IDF curves",
  description: "The 2025 GHD Metro Vancouver rainfall IDF curves for the six zones: depth and intensity by duration and return period, with climate-adjusted values and a CSV download.",
  path: "/metro-vancouver",
});

export default function Page() {
  return (
    <Suspense fallback={<div className="oi-page text-sm text-muted">Loading...</div>}>
      <MetroView />
    </Suspense>
  );
}
