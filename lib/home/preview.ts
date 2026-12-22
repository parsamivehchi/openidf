// The words and sizes of the home link preview (app/opengraph-image.tsx), kept apart from the drawing so
// tests/home/home.test.ts can prove that every line fits its column and the stack fits the picture.
// Each line of text is one entry here and is never wrapped by the renderer: an earlier version let the
// boxes shrink, and the title ran into the line under it.

export const PREVIEW = { w: 1200, h: 630, pad: 64, left: 624, gap: 40 } as const;

export const BRAND = { h: 68, icon: 64, name: "OpenIDF", nameSize: 40, sub: "Rainfall curves for Canada", subSize: 22 } as const;
export const TITLE = { size: 60, lead: 63, tracking: -2, lines: ["Official rainfall IDF", "curves, and the design", "storms built from them."] } as const;
export const SUB = { size: 28, lead: 38, above: 20, lines: ["ECCC stations and the 2025 Metro Vancouver", "zones, side by side. Open source."] } as const;
export const CHIPS = { h: 48, size: 21, padX: 15, dot: 12, dotGap: 10, gap: 10, labels: ["Stations", "Zones", "Compare", "Design storms"] } as const;
export const CARD = { pad: 28, size: 20, foot: 18, footLead: 26 } as const;

/** Height of the left column with nothing between its three blocks. What is left of the picture is the space between them. */
export const leftHeight = (): number => BRAND.h + TITLE.lines.length * TITLE.lead + SUB.above + SUB.lines.length * SUB.lead + CHIPS.h;
/** Width inside the card on the right. */
export const cardInner = (): number => PREVIEW.w - PREVIEW.pad * 2 - PREVIEW.left - PREVIEW.gap - CARD.pad * 2;
