"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { HomeLink } from "./actions.tsx";
import { ErrorPage } from "./ErrorPage.tsx";

// A page that threw: our fault, or the connection dropped while a part of the page was still to load.
function watch(change: () => void) {
  window.addEventListener("online", change);
  window.addEventListener("offline", change);
  return () => {
    window.removeEventListener("online", change);
    window.removeEventListener("offline", change);
  };
}

export function Broken({ digest, retry }: { digest?: string; retry: () => void }) {
  const offline = useSyncExternalStore(watch, () => !navigator.onLine, () => false);
  // Reload only once the connection is back: a reload while offline would leave the browser's own page.
  // Remembered in a ref: the store above re-renders on the same "online" event, before any second listener runs.
  const wasOffline = useRef(false);
  useEffect(() => {
    if (offline) wasOffline.current = true;
    else if (wasOffline.current) window.location.reload();
  }, [offline]);
  return (
    <>
      <title>{offline ? "You are offline | OpenIDF" : "This page broke | OpenIDF"}</title>
      <meta name="robots" content="noindex" />
      <ErrorPage
        kind={offline ? "offline" : "500"}
        reference={offline ? undefined : digest}
        actions={
          <>
            <button type="button" className="oe-go" onClick={() => (offline ? navigator.onLine && window.location.reload() : retry())}>
              Try again
            </button>
            <HomeLink />
          </>
        }
      />
    </>
  );
}
