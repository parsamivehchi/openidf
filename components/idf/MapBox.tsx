// The map's frame. One component so the loading box and the loaded map have the same size.
import type { ReactNode } from "react";

export function MapBox({ children }: { children: ReactNode }) {
  return <div className="relative h-72 overflow-hidden rounded-lg border border-border bg-panel-2 sm:h-96">{children}</div>;
}
