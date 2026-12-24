"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copies one value to the clipboard and says so. Quiet when the browser refuses. */
export function CopyButton({ text, label, disabled }: { text: string; label: string; disabled?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <>
      <button
        type="button"
        className="oi-btn"
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          try {
            void navigator.clipboard.writeText(text).then(
              () => {
                setDone(true);
                setTimeout(() => setDone(false), 1500);
              },
              () => {},
            );
          } catch {
            /* clipboard not available */
          }
        }}
      >
        {done ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {done ? "Copied" : "Copy"}
      </button>
      <span className="sr-only" role="status">
        {done ? "Copied" : ""}
      </span>
    </>
  );
}
