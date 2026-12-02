// Copies the MapLibre worker modules into public/ so the browser can load them from a fixed URL.
// MapLibre 6 picks its worker file name at run time, which bundlers cannot resolve on their own.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "maplibre-gl", "dist");
const dest = join(root, "public", "maplibre");
mkdirSync(dest, { recursive: true });
for (const f of readdirSync(src)) {
  if (/^maplibre-gl-(worker|shared)\.mjs$/.test(f)) copyFileSync(join(src, f), join(dest, f));
}
console.log("maplibre worker files copied to public/maplibre");
