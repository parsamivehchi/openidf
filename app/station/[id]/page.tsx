import type { Metadata } from "next";
import { Suspense } from "react";
import { StationView } from "@/components/idf/StationView";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Station ${id}`,
    description: `Official ECCC rainfall intensity-duration-frequency curves and tables for station ${id}.`,
  };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="oi-page text-sm text-muted">Loading...</div>}>
      <StationView id={id} />
    </Suspense>
  );
}
