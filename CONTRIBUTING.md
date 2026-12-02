# Contributing to OpenIDF

Thank you for helping. The rules about data are strict, because a wrong unit or a silently filled gap is worse than a missing value.

## Ways to help

- **Report a wrong value.** Include the source's own page for the same station or zone.
- **Fix a bug or improve wording.** Small pull requests are easiest to review.

## Data honesty rules

1. Show values as the source published them. Nothing is refitted, smoothed or filled in.
2. Missing is `null`, shown as n/a. Never zero, never copied from a neighbour.
3. A file that fails to load or does not match the expected shape is shown as a data gap.
4. Every constant comes from a cited source with its URL in a comment. Never type a number a data file owns.
5. "Not a design value: check with a qualified professional" stays beside design numbers.

## Where the data comes from

- ECCC stations are read at run time from Stormwatch's published files (`/stormwatch/data/idf/v3-40`). Types are copied from Stormwatch `lib/idf/types.ts`; `tests/contract.test.ts` checks a committed fixture against them.
- GHD (2025) data files in `data/ghd` are byte for byte copies. Do not edit them.

## Local development

```bash
npm ci
npm run dev   # proxies the live IDF files through the local server (IDF_DATA_ORIGIN), http://localhost:3130/openidf
npm run gate  # tsc --noEmit, eslint, node --test
```

Check layout with the default Turbopack `next build` and `next start`, not `--webpack`, which drops Tailwind 4 utilities. For a local build set `IDF_DATA_ORIGIN=https://mivehchi.app` so the data can be read.

## Style

The look is Stormwatch's (`docs/STYLE.md` there): Geist, one accent, 4 px radius, flat ruled sections, no card grids, no gradients, no shadows on content. Colours come from the CSS variables in `app/globals.css` (copied from Stormwatch). No em or en dashes anywhere. Plain words a site engineer would say. Works at 360 px in light and dark.
