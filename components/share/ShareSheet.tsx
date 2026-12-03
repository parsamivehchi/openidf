"use client";

// Ported from Stormwatch (commit 090df7b). The share sheet: a native modal <dialog>, so focus stays inside, Escape closes it and focus goes
// back to the button that opened it. It holds the same body as the inline summary picture panels.
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { ShareTarget } from "@/components/share/ShareProvider";
import { ShareBody } from "@/components/share/ShareBody";

export function ShareSheet({ open, target, onClose }: { open: boolean; target: ShareTarget | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      try {
        d.showModal();
      } catch {
        d.setAttribute("open", "");
      }
    } else if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      onCloseRef.current();
    };
    const onClosed = () => {
      const el = opener.current;
      if (el instanceof HTMLElement && el.isConnected) el.focus();
      onCloseRef.current();
    };
    d.addEventListener("cancel", onCancel);
    d.addEventListener("close", onClosed);
    return () => {
      d.removeEventListener("cancel", onCancel);
      d.removeEventListener("close", onClosed);
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="oi-share-title"
      data-share-sheet
      className="m-auto max-h-[calc(100dvh-12px)] w-[min(1000px,calc(100vw-12px))] overflow-y-auto rounded-lg border border-border bg-panel p-0 text-text shadow-[var(--shadow)] backdrop:bg-black/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && target && (
        <div className="p-3">
          <div className="mb-3 flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="eyebrow">Share</p>
              <h2 id="oi-share-title" className="mt-0.5 text-[15px] font-semibold">
                {target.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close the share sheet"
              className="flex h-7 w-7 pointer-coarse:h-11 pointer-coarse:w-11 shrink-0 items-center justify-center rounded-md border border-border-strong text-muted transition-colors duration-75 hover:text-text"
            >
              <X size={14} aria-hidden />
            </button>
          </div>
          <ShareBody target={target} />
        </div>
      )}
    </dialog>
  );
}
