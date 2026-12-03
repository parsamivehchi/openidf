// Ported from Stormwatch components/share/ShareBody.tsx (commit 090df7b, parsamivehchi/stormwatch).
"use client";

// Everything a person does with a picture and a link: pick a size and a theme, look at it, save it,
// copy it, send it. Used inside the share sheet and inline on the pages that have a summary picture.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, Image as ImageIcon, Link2, Mail, Send } from "lucide-react";
import type { ShareTarget } from "@/components/share/ShareProvider";
import { canvasMeasure, pageFonts, paintScene, scenePng, type Fonts } from "@/components/share/paint";
import { currentPageUrl } from "@/components/share/url";
import { resolvedTheme } from "@/components/ThemeToggle";
import { pictureFileName, shareText } from "@/lib/share/format";
import { buildScene } from "@/lib/share/scene";
import { FORMATS, PICKABLE, type FormatId, type ThemeId } from "@/lib/share/types";

const PREFS_KEY = "openidf-share-prefs";

function readPrefs(): { format: FormatId; theme: ThemeId | null } {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    const o = raw ? (JSON.parse(raw) as { format?: string; theme?: string }) : {};
    return {
      format: (PICKABLE as string[]).includes(o.format ?? "") ? (o.format as FormatId) : "wide",
      theme: o.theme === "light" || o.theme === "dark" ? o.theme : null,
    };
  } catch {
    return { format: "wide", theme: null };
  }
}

function savePrefs(format: FormatId, theme: ThemeId): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify({ format, theme }));
  } catch {
    // private window: the choice just is not remembered
  }
}

function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  ta.remove();
  if (!ok) throw new Error("copy blocked");
}

const SEG = "inline-flex h-7 pointer-coarse:h-11 items-center gap-1.5 rounded-md border border-border-strong px-2.5 text-sm font-semibold transition-colors duration-75";
const SEG_ON = "border-text bg-text text-panel";

export function ShareBody({ target }: { target: ShareTarget }) {
  const [format, setFormat] = useState<FormatId>("wide");
  const [theme, setTheme] = useState<ThemeId>("light");
  const [status, setStatus] = useState("");
  const [fonts, setFonts] = useState<Fonts | null>(null);
  const [url, setUrl] = useState("");
  const [canShareFiles, setCanShareFiles] = useState(false);
  const [canShareLink, setCanShareLink] = useState(false);
  const [canCopyImage, setCanCopyImage] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let live = true;
    // Browser-only facts (saved choices, what this browser can do) are read after the first paint, so the server and the first client render agree.
    Promise.resolve().then(() => {
      if (!live) return;
      const p = readPrefs();
      setFormat(p.format);
      setTheme(p.theme ?? resolvedTheme());
      setUrl(currentPageUrl());
      setCanShareLink(typeof navigator.share === "function");
      setCanShareFiles(typeof navigator.canShare === "function" && typeof navigator.share === "function");
      setCanCopyImage(typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write);
    });
    pageFonts().then((f) => live && setFonts(f));
    return () => {
      live = false;
    };
  }, [target]);

  const spec = useMemo(() => {
    try {
      return target.build && url ? target.build(url) : null;
    } catch {
      return null;
    }
  }, [target, url]);
  const scene = useMemo(() => (spec && fonts ? buildScene(spec, { format, theme, measure: canvasMeasure(fonts) }) : null), [spec, fonts, format, theme]);

  useEffect(() => {
    if (scene && fonts && canvas.current) paintScene(canvas.current, scene, fonts, 1);
  }, [scene, fonts]);

  const name = spec ? pictureFileName(spec.fileStem, format, theme, new Date()) : "";
  const text = shareText(target.title, target.summary);
  const say = (s: string) => setStatus(s);

  async function run(label: string, fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      say(`${label} did not work in this browser. ${e instanceof Error ? e.message : ""}`.trim());
    }
  }

  const png = async (): Promise<Blob> => {
    if (!scene || !fonts) throw new Error("The picture is not ready yet.");
    return scenePng(scene, fonts);
  };

  const actions = {
    download: () =>
      run("Saving the picture", async () => {
        saveBlob(await png(), name);
        say(`Saved ${name}`);
      }),
    copyImage: () =>
      run("Copying the picture", async () => {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": png() })]);
        say("Picture copied. Paste it into a message or a document.");
      }),
    copyLink: () =>
      run("Copying the link", async () => {
        await copyText(url);
        say("Link copied.");
      }),
    copyText: () =>
      run("Copying the text", async () => {
        await copyText(`${text} ${url}`);
        say("Text and link copied.");
      }),
    send: () =>
      run("Sharing", async () => {
        const data: ShareData = { title: target.title, text: target.summary, url };
        if (scene && canShareFiles) {
          const file = new File([await png()], name, { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ ...data, files: [file] });
            say("Shared.");
            return;
          }
        }
        await navigator.share(data);
        say("Shared.");
      }),
  };

  const mail = `mailto:?subject=${encodeURIComponent(target.title)}&body=${encodeURIComponent(`${target.summary}\n\n${url}`)}`;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]">
      <div className="min-w-0">
        {target.build ? (
          scene ? (
            <>
              <canvas
                ref={canvas}
                role="img"
                aria-label={scene.alt}
                data-share-canvas
                className="block h-auto w-full border border-border"
                style={{ aspectRatio: `${scene.w} / ${scene.h}` }}
              />
              {scene.dropped.length > 0 && <p className="mt-1.5 text-xs text-muted">This size has no room for: {scene.dropped.join(", ")}. Pick a taller size to see them.</p>}
              <p className="mt-1.5 text-xs text-muted">
                {FORMATS[format].w} by {FORMATS[format].h} px. The picture prints its source, the data version, the not-a-design-value sentence and this page&apos;s address.
              </p>
            </>
          ) : spec === null ? (
            <p className="rounded-md border border-border bg-panel-2 px-3 py-3 text-sm text-muted" role="status">
              The summary picture is made as soon as this page&apos;s data has loaded. Until then, you can still send the link.
            </p>
          ) : (
            <p className="rounded-md border border-border bg-panel-2 px-3 py-3 text-sm text-muted" role="status">
              Drawing the picture...
            </p>
          )
        ) : target.pending ? (
          <p className="rounded-md border border-border bg-panel-2 px-3 py-3 text-sm text-muted" role="status">
            Drawing when data loads. You can still send the link.
          </p>
        ) : (
          <p className="rounded-md border border-border bg-panel-2 px-3 py-3 text-sm text-muted">
            This page has no summary picture. The link carries the whole view, and the tables have CSV downloads.
          </p>
        )}
      </div>

      <div className="min-w-0 space-y-4">
        {spec && (
          <>
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">Size</p>
              <div role="group" aria-label="Picture size" className="flex flex-wrap gap-1.5">
                {PICKABLE.map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={format === f}
                    title={`${FORMATS[f].w} by ${FORMATS[f].h} px, good for ${FORMATS[f].use}`}
                    onClick={() => {
                      setFormat(f);
                      savePrefs(f, theme);
                    }}
                    className={`${SEG} ${format === f ? SEG_ON : ""}`}
                  >
                    {FORMATS[f].label}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted">Good for {FORMATS[format].use}.</p>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">Look</p>
              <div role="group" aria-label="Picture theme" className="flex gap-1.5">
                {(["light", "dark"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={theme === t}
                    onClick={() => {
                      setTheme(t);
                      savePrefs(format, t);
                    }}
                    className={`${SEG} ${theme === t ? SEG_ON : ""}`}
                  >
                    {t === "light" ? "Paper" : "Night"}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <button type="button" onClick={actions.download} disabled={!scene} className="oi-btn oi-btn-primary justify-center">
                <Download size={14} aria-hidden />
                Download PNG
              </button>
              {canCopyImage && (
                <button type="button" onClick={actions.copyImage} disabled={!scene} className="oi-btn justify-center">
                  <ImageIcon size={14} aria-hidden />
                  Copy picture
                </button>
              )}
            </div>
          </>
        )}

        <div>
          <label htmlFor="oi-share-url" className="mb-1.5 block text-xs font-medium text-muted">
            Link to this view
          </label>
          <input
            id="oi-share-url"
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            className="tnum h-7 pointer-coarse:h-11 w-full rounded-md border border-border-strong bg-panel px-2 text-xs text-text"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={actions.copyLink} className="oi-btn">
              <Link2 size={14} aria-hidden />
              Copy link
            </button>
            <button type="button" onClick={actions.copyText} className="oi-btn" title="The sentence that describes the page, then the link">
              <Copy size={14} aria-hidden />
              Copy text
            </button>
            {canShareLink && (
              <button type="button" onClick={actions.send} className="oi-btn" title={canShareFiles && scene ? "Send the picture and the link with an app on this device" : "Send the link with an app on this device"}>
                <Send size={14} aria-hidden />
                Send...
              </button>
            )}
            <a href={mail} className="oi-btn">
              <Mail size={14} aria-hidden />
              Email
            </a>
          </div>
        </div>

        <p role="status" aria-live="polite" className="min-h-5 text-sm">
          {status && (
            <span className="inline-flex items-start gap-1.5">
              <Check size={15} aria-hidden className="mt-0.5 shrink-0 text-ok" />
              <span>{status}</span>
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
