import type { Metadata } from "next";
import { pageMeta, pictureQuery } from "@/lib/seo";
import { Suspense } from "react";
import { CompareView } from "@/components/idf/CompareView";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  return pageMeta({
    title: "Compare ECCC and GHD",
    description: "An ECCC rainfall IDF station beside a Metro Vancouver (GHD 2025) zone: same durations and return periods, side by side and as a ratio table.",
    path: "/compare",
    picture: pictureQuery("compare", sp, ["station", "zone", "metric", "rp"]),
  });
}

export default function Page() {
  return (
    <Suspense fallback={<div className="oi-page text-sm text-muted">Loading...</div>}>
      <CompareView />
    </Suspense>
  );
}
