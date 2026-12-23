import { jsonLdText } from "@/lib/jsonld";

/** One block of structured data in the server HTML. Render it from a server component only. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(data) }} />;
}
