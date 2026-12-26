import type { ReactNode } from "react";
import { Live } from "./Live.tsx";
import { DRAWING, Picture } from "./Picture.tsx";
import { WORDS, type Kind } from "./words.ts";
import "./errors.css";

// Every error page: the words and the way out first (also for keyboard and screen reader), then the drawing.
// No hooks here, so the 404 is drawn on the server and the error boundaries can use it too.
export function ErrorPage({ kind, actions, reference }: { kind: Kind; actions: ReactNode; reference?: string }) {
  const w = WORDS[kind];
  return (
    <div className="oe" data-kind={kind}>
      <div className="oe-grid">
        <div className="oe-words">
          <p className="oe-eyebrow">{w.eyebrow}</p>
          <h1>{w.title}</h1>
          <p className="oe-line">{w.line}</p>
          {kind === "404" && <p className="oe-tip" data-tip aria-live="polite" />}
          <div className="oe-out">{actions}</div>
          {reference && <p className="oe-ref">Reference {reference}</p>}
        </div>
        <figure className="oe-toy">
          <div className="oe-stage" data-label={DRAWING.label}>
            <Picture />
          </div>
          <p className="oe-say" aria-live="polite">
            {DRAWING.hint}
          </p>
        </figure>
      </div>
      {kind !== "offline" && <Live kind={kind} />}
    </div>
  );
}
