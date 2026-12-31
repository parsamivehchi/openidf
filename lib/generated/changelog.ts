// Generated from CHANGELOG.md by scripts/build-changelog.mjs. Do not edit by hand.
import type { Release } from "../changelog.ts";

export const RELEASES: Release[] = [
  {
    "heading": "2026-12-31",
    "date": "2026-12-31",
    "items": [
      "The footer More apps list names personal tools only."
    ]
  },
  {
    "heading": "2026-12-24",
    "date": "2026-12-24",
    "items": [
      "A quieter look on every page, shared with Stormwatch: cards set apart by tone and soft depth instead of outlines, one typeface, sentence case, one footer. On phones the page links are in a menu.",
      "The start page reads one published value: move the duration and return period sliders, or touch the curves.",
      "Station pages put that reading beside the curves, and the tables mark the same row, column and cell.",
      "Place shows the map beside the nearest stations. Press a station's name for its curves, or its row for Curves, Compare and Storm. Enter on a station name opens the first match.",
      "A large value can be copied with its source, a press on a table cell reads it, and the address keeps the choice. Metro Vancouver pages read one value the same way.",
      "Compare says its finding first, with each ratio drawn as a bar. Design storm puts the storm beside its settings."
    ]
  },
  {
    "heading": "2026-12-23",
    "date": "2026-12-23",
    "items": [
      "The place map opens on the whole country with a dot for every ECCC station. Click or tap a dot to see the stations there.",
      "Searching a place with no station by that name (Seattle, say) now says to click it on the map or type its latitude and longitude, and keeps the places to try on screen.",
      "A station name typed with accents or punctuation (Montréal, St. John's) now finds the station.",
      "Picking a place on the map or from the places to try clears what was typed in the search box.",
      "Design storm opens on a worked example instead of an empty box: Vancouver Sea Island CCG, 100 year, 24 hours, labelled Example, with its chart, totals and downloads. Beside the station field are links to the example, to Zone 3 and to Find a station.",
      "The design storm station field lists matching stations as you type. Arrow keys and Enter pick one.",
      "On a phone, a table wider than the screen shades its right edge and says which return periods are still to the side. The station tables' record column is now headed Years.",
      "On a phone, station and Metro Vancouver pages no longer scroll past their end into blank space."
    ]
  },
  {
    "heading": "2026-12-22",
    "date": "2026-12-22",
    "items": [
      "Station pages carry their intensity and depth tables in the page itself, with the ECCC version and release date, so they can be read and searched without waiting for the station file. Both tables now show; the Intensity and Depth choice sets the chart and which table comes first.",
      "Every ECCC station is listed by province and territory, under Stations.",
      "Station pages: the heading carries the station's name from the first load, the title and description start with the name and fit a search result, and each page links to the stations nearby."
    ]
  },
  {
    "heading": "2026-12-21",
    "date": "2026-12-21",
    "items": [
      "A simple home page: what OpenIDF is, one button that opens the app, and the seven published curves of a real ECCC station (Vancouver Sea Island CCG). Finding a place moved to its own page, /find, and old links that name a place still open it.",
      "Link previews redrawn. The home preview had text on top of text; it is now laid out line by line and shows real curves. On every other preview the numbers and units are spaced properly, and each label at the end of a curve is tied to its own line. Compare with no station chosen has its own preview instead of an error message."
    ]
  },
  {
    "heading": "2026-12-03",
    "date": "2026-12-03",
    "items": [
      "Places in the United States: picking a place in the US now shows NOAA Atlas 14 for that point (intensity and depth for 5 minutes to 24 hours, 2 to 100 years, annual maximum series like the ECCC files), with the atlas volume, version and region, a link to the same place on NOAA's site, and \"Not a design value\". NOAA's numbers are a grid estimate, not a gauge, and the page says so. Washington and Oregon have no NOAA Atlas 14 estimate: the page says that plainly instead of only listing Canadian stations far away. Chicago is one of the places to try.",
      "Simpler pages: one short line under each title, a \"Not a design value\" badge beside it, extra options (return period, climate scenario, curve, station facts, sources, the full table) one tap away, one shared \"Why?\" for the zone caveat, a two-line footer, and 44 px tap targets on phones. Every source, licence, version and caveat is still on the page or one tap away."
    ]
  },
  {
    "heading": "2026-12-02",
    "date": "2026-12-02",
    "items": [
      "Share sheet and summary pictures on every page: station curves, Metro Vancouver zone, Compare and Design storm each make a wide, square or tall picture in paper or night colours, to download, copy, or send. Every picture prints the source, the data version, \"Not a design value: check with a qualified professional.\" and the page address with your choices in it. Copy link reopens the same view, and each page now has its own share card.",
      "Citations and sharing fixes: export headers no longer read \"Source: Licence\", full references for the Chicago and alternating block methods, no unverified section numbers or report claims, a sitemap, a canonical address and share card for every page, real 404s for unknown stations, the Stormwatch link keeps your place, Back steps through choices, and the chart end labels and dark map controls are readable. The dead funding links are switched off.",
      "Design storm builder: build a Chicago (Keifer and Chu, 1957) or alternating block storm from an ECCC station or a Metro Vancouver zone, at any published return period, for 1 to 72 hours (as far as the source goes) in 5, 10, 15, 30 or 60 minute steps. The storm total is the IDF depth for the duration, matched to within 0.1 mm.",
      "Design storm downloads: an EPA SWMM 5 rain file, CSV and JSON, each opening with the source, method, return period, duration, step, units, build and the \"not a design value\" line.",
      "The NRCS Type IA and Type II distributions and the AES (Hogg, 1980) distributions are not offered: their tables could not be fetched from the agency's own publication. About says what was read and why.",
      "What's new page: this version history, with the build the site is running.",
      "Opengraph image for shared links.",
      "First version: find a place (nearest ECCC IDF stations), station curves and tables, the 2025 GHD Metro Vancouver curves with climate multipliers, a station against zone comparison with a ratio table, and an About page with sources, licences and how to cite.",
      "One suite header (Stormwatch | OpenIDF) and one footer shared with Stormwatch."
    ]
  }
];
