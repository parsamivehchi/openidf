import type { Metadata } from "next";
import { Home } from "@/components/home/Home";
import { JsonLd } from "@/components/JsonLd";
import { webApplication } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";

const TITLE = "OpenIDF: rainfall IDF curves for Canada";

const DESCRIPTION = "Official ECCC rainfall intensity-duration-frequency curves and the 2025 Metro Vancouver zones, side by side, and the design storms built from them. Free and open source.";

export const metadata: Metadata = {
  ...pageMeta({
    title: TITLE,
    description: DESCRIPTION,
    path: "/",
  }),
  title: { absolute: TITLE },
};

export default function Page() {
  return (
    <>
      <JsonLd data={webApplication(DESCRIPTION)} />
      <Home />
    </>
  );
}
