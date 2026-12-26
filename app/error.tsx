"use client";

import { Broken } from "@/components/errors/Broken";

export default function RouteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <Broken digest={error.digest} retry={retry} />;
}
