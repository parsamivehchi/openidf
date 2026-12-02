# OpenIDF

An open source tool for reading rainfall intensity-duration-frequency (IDF) curves for Canada. Companion to [Stormwatch](https://mivehchi.app/stormwatch); the two share one look, one header switcher and one footer.

Live at **https://mivehchi.app/openidf**

- **Find a place**: click the map or type coordinates, see the nearest Environment and Climate Change Canada (ECCC) stations.
- **Station**: published curves, depth and intensity tables, 95% limits, CSV with provenance.
- **Metro Vancouver**: the 2025 GHD regional curves for the six zones, with climate multipliers.
- **Compare**: an ECCC station beside a GHD zone, with a ratio table.
- **About**: sources, licences, limits and how to cite.

Values are shown as published and are **not design values**: check with a qualified professional.

## Data

ECCC files are read at run time from the files Stormwatch publishes (same host, no copy). GHD (2025) data files are in `data/ghd`, copied byte for byte from parsamivehchi/water-mivehchi. See the About page for licences.

## Develop

```bash
npm ci
npm run dev    # http://localhost:3130/openidf
npm run gate
```

Code is MIT licensed. Funding links: [Buy me a coffee](https://www.buymeacoffee.com/parsamivehchi), [GitHub Sponsors](https://github.com/sponsors/parsamivehchi).
