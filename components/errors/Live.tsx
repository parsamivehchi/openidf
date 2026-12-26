"use client";

import { useEffect, useRef } from "react";

// The only part of the error pages that ships with other pages: it fetches the toy when an error page is on screen.
export function Live({ kind }: { kind: "404" | "500" }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = ref.current?.closest<HTMLElement>(".oe");
    const off = new AbortController();
    if (root)
      import("./toy.ts")
        .then((m) => {
          if (!off.signal.aborted) m.start(root, kind, off.signal);
        })
        // The words and the way out need no script: a toy that cannot load stays a still picture.
        .catch(() => {});
    return () => off.abort();
  }, [kind]);
  return <span ref={ref} hidden />;
}
