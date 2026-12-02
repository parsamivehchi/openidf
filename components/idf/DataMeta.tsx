"use client";

// The ECCC release behind the numbers, read live from the data file's own fields.
import { Gap, endSentence } from "@/components/ui";
import { useIdfIndex } from "@/components/useIdf";

export function DataMeta() {
  const { load, retry } = useIdfIndex();
  if (load.state === "loading") return <p className="oi-aside">Reading the release details from the data file...</p>;
  if (load.state === "error") return <Gap action={{ label: "Try again", onClick: retry }}>The data file did not load, so the release details cannot be shown: {endSentence(load.message)}</Gap>;
  const m = load.value.meta;
  return (
    <dl className="oi-facts tnum">
      <dt>Source</dt>
      <dd>{m.source}</dd>
      <dt>Version</dt>
      <dd>
        {m.version}, released {m.released}
      </dd>
      <dt>Stations</dt>
      <dd>{load.value.stations.length}</dd>
      <dt>Files</dt>
      <dd>
        <a className="oi-link" href={m.url} target="_blank" rel="noreferrer">
          {m.url}
        </a>
      </dd>
      <dt>Licence</dt>
      <dd>{m.licence}</dd>
      {m.notes.map((n, i) => (
        <div key={i} className="contents">
          <dt>{i === 0 ? "Notes" : ""}</dt>
          <dd>{n}</dd>
        </div>
      ))}
    </dl>
  );
}
