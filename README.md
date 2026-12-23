# OpenIDF

An open source tool for reading rainfall intensity-duration-frequency (IDF) curves for Canada. Companion to [Stormwatch](https://mivehchi.app/stormwatch); the two share one look, one header switcher and one footer.

Live at **https://mivehchi.app/openidf**

- **Find a place**: click a station dot or anywhere on the map, or type coordinates, and see the nearest Environment and Climate Change Canada (ECCC) stations.
- **Station**: published curves, depth and intensity tables, 95% limits, CSV with provenance. The tables are in the page's HTML.
- **Stations**: every ECCC station listed by province and territory.
- **Metro Vancouver**: the 2025 GHD regional curves for the six zones, with climate multipliers.
- **Compare**: an ECCC station beside a GHD zone, with a ratio table.
- **Design storm**: a Chicago or alternating block storm from a station or a zone, any published return period, with an EPA SWMM rain file, CSV and JSON. The NRCS Type IA and II and the AES storms are not offered, because their tables were not available from the agency's own publication; the About page says what was read.
- **What's new**: the version history.
- **About**: sources, licences, limits and how to cite.

Values are shown as published and are **not design values**: check with a qualified professional.

## Data

ECCC files are read at run time from the files Stormwatch publishes (same host, no copy). GHD (2025) data files are in `data/ghd`, copied byte for byte from parsamivehchi/water-mivehchi. See the About page for licences.

## Develop

```bash
npm ci
npm run dev    # http://localhost:3130/openidf
npm run gate
node scripts/check-station-tables.mjs https://mivehchi.app/openidf --all   # live tables against the station files
```

Code is MIT licensed.
