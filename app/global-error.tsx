"use client";

import { useEffect, useState } from "react";
import "./globals.css";
import "./openidf.css";
import "@/components/errors/errors.css";
import { BASE_PATH } from "@/lib/base";
import { applyTheme, readTheme } from "@/lib/settings";

// The layout itself failed, so this draws its own document, without the top bar. Next loads this file with every
// page, so it holds only the words and the two ways on; the drawing is fetched when the page is needed.
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [full, setFull] = useState<typeof import("@/components/errors/Broken") | null>(null);
  useEffect(() => {
    applyTheme(readTheme());
    import("@/components/errors/Broken").then(setFull, () => {});
  }, []);
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body className="h-full">
        <main className="h-full overflow-y-auto">
          {full ? (
            <full.Broken digest={error.digest} retry={retry} />
          ) : (
            <div className="oe-words p-4">
              <h1>This page broke on our side</h1>
              <div className="oe-out">
                <button type="button" className="oe-go" onClick={() => retry()}>
                  Try again
                </button>
                <a className="oe-link" href={BASE_PATH || "/"}>
                  Back to OpenIDF
                </a>
              </div>
            </div>
          )}
        </main>
      </body>
    </html>
  );
}
