// Confirms the live site serves a given commit: reads the x-build header the app puts on
// every response and compares it with the expected short commit id.
// Usage: node scripts/check-live.mjs <url> <short-sha>
const [url, want] = process.argv.slice(2);
if (!url || !want) {
  console.error("usage: node scripts/check-live.mjs <url> <short-sha>");
  process.exit(2);
}

for (let attempt = 1; attempt <= 12; attempt++) {
  try {
    const res = await fetch(url, { redirect: "manual", headers: { "Cache-Control": "no-cache" } });
    const got = res.headers.get("x-build");
    console.log(`attempt ${attempt}: HTTP ${res.status}, live build ${got ?? "none"} (want ${want})`);
    if (got === want) process.exit(0);
  } catch (e) {
    console.log(`attempt ${attempt}: ${e instanceof Error ? e.message : e}`);
  }
  await new Promise((r) => setTimeout(r, 10_000));
}
console.error(`The live site is not serving commit ${want}.`);
process.exit(1);
