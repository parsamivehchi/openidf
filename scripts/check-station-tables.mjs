// Proves a deployed (or locally previewed) site: fetches station pages as plain HTML, with no browser,
// and compares every cell of the intensity and depth tables with the station file Stormwatch publishes.
//
//   node scripts/check-station-tables.mjs https://mivehchi.app/openidf            (a sample, two per province)
//   node scripts/check-station-tables.mjs https://mivehchi.app/openidf --all      (every station)
//   node scripts/check-station-tables.mjs http://localhost:8787/openidf 6158731   (named stations)
//   DATA=https://mivehchi.app/stormwatch/data/idf/v3-40 sets where the files are read from.

const [base, ...rest] = process.argv.slice(2);
if (!base) {
  console.error("usage: node scripts/check-station-tables.mjs <app url> [--all | station ids]");
  process.exit(2);
}
const data = process.env.DATA ?? "https://mivehchi.app/stormwatch/data/idf/v3-40";
const get = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
};
const index = JSON.parse(await get(`${data}/index.json`));
let ids = rest.filter((a) => a !== "--all");
if (rest.includes("--all")) ids = index.stations.map((r) => r[0]);
else if (!ids.length) {
  const seen = {};
  ids = index.stations.filter((r) => (seen[r[2]] = (seen[r[2]] ?? 0) + 1) <= 2).map((r) => r[0]);
}

function rows(html, unit) {
  const caption = new RegExp(`<caption[^>]*>[^<]*rainfall ${unit} by duration and return period</caption>.*?<tbody>(.*?)</tbody>`, "s").exec(html);
  if (!caption) return null;
  return [...caption[1].matchAll(/<tr>(.*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map((c) => c[1]));
}

const bad = [];
let cells = 0;
async function check(id) {
  try {
    const file = JSON.parse(await get(`${data}/stations/${id}.json`));
    const html = await get(`${base}/station/${id}`);
    for (const [unit, grid] of [["intensity in millimetres per hour", file.station.rate], ["depth in millimetres", file.station.depth]]) {
      const got = rows(html, unit);
      if (!got) return bad.push(`${id}: no ${unit} table in the HTML`);
      const want = file.durations.map((d, i) => [d, String(file.station.years[i] ?? "n/a"), ...file.returnPeriods.map((_, k) => grid[i]?.[k]?.toFixed(1) ?? "n/a")]);
      if (JSON.stringify(got) !== JSON.stringify(want)) return bad.push(`${id}: ${unit} differs from the file`);
      cells += file.durations.length * file.returnPeriods.length;
    }
    if (!html.includes(`ECCC version ${file.version}`) && !html.includes(`ECCC version <!-- -->${file.version}`)) bad.push(`${id}: ECCC version not on the page`);
    if (!html.includes("Not a design value")) bad.push(`${id}: no "Not a design value"`);
    if (!html.includes('"@type":"Dataset"')) bad.push(`${id}: no Dataset markup`);
  } catch (err) {
    bad.push(`${id}: ${err.message}`);
  }
}
const queue = [...ids];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await check(queue.shift()); }));
for (const line of bad.slice(0, 30)) console.error(line);
console.log(`${ids.length} station pages, ${cells} table cells compared, ${bad.length} problems`);
process.exit(bad.length ? 1 : 0);
