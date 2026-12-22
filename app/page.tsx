import type { Metadata } from "next";
import { Home } from "@/components/home/Home";
import { pageMeta } from "@/lib/seo";

const TITLE = "OpenIDF: rainfall IDF curves for Canada";

export const metadata: Metadata = {
  ...pageMeta({
    title: TITLE,
    description: "Official ECCC rainfall intensity-duration-frequency curves and the 2025 Metro Vancouver zones, side by side, and the design storms built from them. Free and open source.",
    path: "/",
  }),
  title: { absolute: TITLE },
};

export default function Page() {
  return <Home />;
}
