import { BASE_PATH } from "../../lib/base.ts";
import { fetchIndex, readIndex } from "../../lib/idf/data.ts";
import { PROVINCES } from "../../lib/provinces.ts";
import { titleCase } from "../../lib/share/format.ts";
import { START } from "./picture.ts";
import { read } from "./rarity.ts";
import { suggest, wantsStations } from "./suggest.ts";

/** Loaded only while an error page is on screen (see Live.tsx). */
export function start(root: HTMLElement, kind: "404" | "500", signal: AbortSignal) {
  if (kind === "404") void tip(root, signal);
  play(root, kind === "404", signal);
}

/** Built with textContent from our own lists only; the asked address is never written into the page. */
async function tip(root: HTMLElement, signal: AbortSignal) {
  const slot = root.querySelector("[data-tip]");
  if (!slot) return;
  const path = window.location.pathname;
  // The station list is read only for a station address. If it cannot be read, the tip leads to Find.
  const stations = wantsStations(path, BASE_PATH)
    ? await fetchIndex()
        .then((f) => readIndex(f).map((s) => ({ id: s.id, prov: s.prov, name: titleCase(s.name) })))
        .catch(() => [])
    : [];
  const found = suggest(path, BASE_PATH, { stations, provinces: PROVINCES });
  if (!found || signal.aborted) return;
  const a = document.createElement("a");
  a.href = `${BASE_PATH}${found.href}`;
  a.textContent = found.label;
  slot.replaceChildren(`${found.lead} `, a);
}

function play(root: HTMLElement, speaks: boolean, signal: AbortSignal) {
  const stage = root.querySelector<HTMLElement>(".oe-stage");
  const say = root.querySelector(".oe-say");
  if (!stage || !say) return;
  const el = (name: string) => stage.querySelector(`[data-${name}]`) as HTMLElement;
  const once = stage.querySelector(".oe-once") as HTMLElement;
  const go = speaks ? root.querySelector(".oe-go") : null;
  let { x, y } = START;
  let held = false;
  const put = (nx: number, ny: number) => {
    x = Math.min(460, Math.max(46, nx));
    y = Math.min(134, Math.max(14, ny));
    const r = read(x, y);
    const left = `${x / 4.8}%`;
    const top = `${y / 1.68}%`;
    Object.assign(el("point").style, { left, top });
    Object.assign(el("drop").style, { left, top, height: `${(146 - y) / 1.68}%` });
    Object.assign(el("mark").style, { left, top: `${Math.max(y, 30) / 1.68}%` });
    el("mark").classList.toggle("oe-flip", x > 200);
    once.textContent = r.rare.startsWith("once in ") ? "once in " : "";
    el("rare").textContent = r.rare.replace("once in ", "");
    stage.classList.toggle("oe-in", r.inside);
    go?.classList.toggle("oe-lit", r.inside);
    if (speaks) say.textContent = r.say;
  };
  const point = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    put(((e.clientX - r.left) / r.width) * 480, ((e.clientY - r.top) / r.height) * 168);
  };
  stage.addEventListener(
    "pointerdown",
    (e) => {
      held = true;
      stage.setPointerCapture(e.pointerId);
      point(e);
    },
    { signal },
  );
  stage.addEventListener("pointermove", (e) => (held || e.pointerType === "mouse") && point(e), { signal });
  for (const up of ["pointerup", "pointercancel"]) stage.addEventListener(up, () => (held = false), { signal });
  stage.addEventListener(
    "keydown",
    (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const move = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
      if (!move) return;
      e.preventDefault();
      put(x + move[0], y + move[1]);
    },
    { signal },
  );
  stage.tabIndex = 0;
  stage.setAttribute("role", "group");
  stage.setAttribute("aria-label", stage.dataset.label ?? "");
  root.dataset.live = "";
}
