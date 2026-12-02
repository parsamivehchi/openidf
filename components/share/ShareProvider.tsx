"use client";

// One share sheet for the whole app. A page says what it can share (a title, a sentence, and a way
// to build its picture); the Share button in the top bar and on the page open the same sheet.
// Ported from Stormwatch components/share/ShareProvider.tsx (commit 090df7b, parsamivehchi/stormwatch).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { BentoSpec } from "@/lib/share/types";
import { ShareSheet } from "@/components/share/ShareSheet";

export interface ShareTarget {
  title: string;
  /** One plain sentence: what the page shows. Pasted with the link. */
  summary: string;
  /** The picture, or null while the data is still loading. Absent: the page has link sharing only. */
  build?: (url: string) => BentoSpec | null;
}

interface Ctx {
  open: () => void;
  register: (get: () => ShareTarget | null) => () => void;
}

const ShareContext = createContext<Ctx | null>(null);

export function useShare(): Ctx {
  const c = useContext(ShareContext);
  if (!c) throw new Error("useShare needs a ShareProvider");
  return c;
}

/** Called by a page: what it can share. The getter is read when the sheet opens, so it is always current. */
export function useSharePage(get: () => ShareTarget | null): void {
  const { register } = useShare();
  const ref = useRef(get);
  useEffect(() => {
    ref.current = get;
  });
  useEffect(() => register(() => ref.current()), [register]);
}

export function ShareProvider({ children }: { children: ReactNode }) {
  const getter = useRef<(() => ShareTarget | null) | null>(null);
  const [target, setTarget] = useState<ShareTarget | null>(null);
  const [open, setOpen] = useState(false);

  const register = useCallback((get: () => ShareTarget | null) => {
    getter.current = get;
    return () => {
      if (getter.current === get) getter.current = null;
    };
  }, []);

  const show = useCallback(() => {
    const t = getter.current ? getter.current() : null;
    setTarget(
      t ?? {
        title: typeof document !== "undefined" ? document.title.replace(/ \| OpenIDF$/, "") : "OpenIDF",
        summary: "An OpenIDF page: official rainfall intensity-duration-frequency curves for Canada, and design storms built from them.",
      },
    );
    setOpen(true);
  }, []);

  const ctx = useMemo<Ctx>(() => ({ open: show, register }), [show, register]);
  return (
    <ShareContext.Provider value={ctx}>
      {children}
      <ShareSheet open={open} target={target} onClose={() => setOpen(false)} />
    </ShareContext.Provider>
  );
}
