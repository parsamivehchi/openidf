import { previewImage } from "@/lib/share/og";
import { ogSpec, type OgKind } from "@/lib/share/og-spec";

// The picture shown when an OpenIDF page is shared: p=station|metro|compare|storm plus the same
// choices the page reads from its address. Drawn by the same code as the share sheet's pictures.
const KINDS: OgKind[] = ["station", "metro", "compare", "storm"];

export async function GET(req: Request): Promise<Response> {
  const sp = new URL(req.url).searchParams;
  const p = sp.get("p") as OgKind;
  if (!KINDS.includes(p)) return new Response("Unknown picture", { status: 404 });
  const spec = await ogSpec(p, (k) => sp.get(k));
  const res = previewImage(spec, "dark");
  res.headers.set("Cache-Control", "public, max-age=3600, s-maxage=3600");
  return res;
}
