// The map's frame. One component so the loading box and the loaded map have the same size.
import type { ReactNode } from "react";

export function MapBox({ children }: { children: ReactNode }) {
  return <div className="relative h-72 overflow-hidden rounded-[20px] bg-panel-2 shadow-[var(--sh-rest)] sm:h-96 lg:h-[620px]">{children}</div>;
}
