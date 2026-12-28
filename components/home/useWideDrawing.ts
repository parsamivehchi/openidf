"use client";

import { useEffect, useRef, useState } from "react";
import { homePicture, type HomePicture } from "@/lib/home/curves";

/**
 * From 1200 px the start page's card is as wide as the room left beside the words. The drawing is then laid
 * out again at the box's own size, one unit to one pixel, so its words are not scaled up with it. The
 * stylesheet fixes the box's height, so nothing below moves. Narrower screens keep the server's drawing.
 */
export function useWideDrawing(pic: HomePicture, pad: { l: number; r: number; t: number; b: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wide = window.matchMedia("(min-width: 1200px)");
    const read = () => {
      const w = Math.round(el.clientWidth || el.getBoundingClientRect().width);
      const h = Math.round(el.clientHeight || el.getBoundingClientRect().height);
      setSize(wide.matches && w > 0 && h > 0 ? { w, h } : null);
    };
    const box = new ResizeObserver(read);
    box.observe(el);
    wide.addEventListener("change", read);
    return () => {
      box.disconnect();
      wide.removeEventListener("change", read);
    };
  }, []);
  return [ref, size ? homePicture(size.w, size.h, pad) : pic] as const;
}
