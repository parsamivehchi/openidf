import { BASE_PATH } from "../../lib/base.ts";

// Plain anchors: they work without script, load nothing ahead, and a full load is the safest way out of a broken page.
export function HomeLink({ primary = false }: { primary?: boolean }) {
  return (
    <a className={primary ? "oe-go" : "oe-link"} href={BASE_PATH || "/"}>
      Back to OpenIDF
    </a>
  );
}

export function WorkLinks() {
  return (
    <>
      <a className="oe-link" href={`${BASE_PATH}/find`}>
        Find a place
      </a>
      <a className="oe-link" href={`${BASE_PATH}/compare`}>
        Compare
      </a>
      <a className="oe-link" href={`${BASE_PATH}/design-storm`}>
        Design storm
      </a>
    </>
  );
}
