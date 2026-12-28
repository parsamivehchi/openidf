"use client";

import { useEffect, useRef, useState } from "react";
import { homePicture, type HomePicture } from "@/lib/home/curves";

/**
 * From 1200 px the start page's card is as wide as the room left beside the words. The server draws a wide
 * picture for it; once running, it is laid out again at the box's own size, one unit to one pixel, so its
 * words are not scaled. The stylesheet fixes the box's height, so nothing below moves.
 */
export function useWideDrawing(wide: HomePicture, pad: { l: number; r: number; t: number; b: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // A hidden drawing (narrow screens) measures 0 and keeps the server's.
    const box = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const w = Math.round(r.width);
      const h = Math.round(r.height);
      setSize(w > 0 && h > 0 ? { w, h } : null);
    });
    box.observe(el);
    return () => box.disconnect();
  }, []);
  return [ref, size ? homePicture(size.w, size.h, pad) : wide] as const;
}
