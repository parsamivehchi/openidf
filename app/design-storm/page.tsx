import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Suspense } from "react";
import { DesignStormView } from "@/components/idf/DesignStormView";

export const metadata: Metadata = pageMeta({
  title: "Design storm builder",
  description: "Build a Chicago or alternating block design storm from an ECCC station or a Metro Vancouver zone, and export it for EPA SWMM.",
  path: "/design-storm",
});

export default function Page() {
  return (
    <Suspense fallback={<div className="oi-page text-sm text-muted">Loading...</div>}>
      <DesignStormView />
    </Suspense>
  );
}
