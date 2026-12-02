import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Suspense } from "react";
import { CompareView } from "@/components/idf/CompareView";

export const metadata: Metadata = pageMeta({
  title: "Compare ECCC and GHD",
  description: "An ECCC rainfall IDF station beside a Metro Vancouver (GHD 2025) zone: same durations and return periods, side by side and as a ratio table.",
  path: "/compare",
});

export default function Page() {
  return (
    <Suspense fallback={<div className="oi-page text-sm text-muted">Loading...</div>}>
      <CompareView />
    </Suspense>
  );
}
