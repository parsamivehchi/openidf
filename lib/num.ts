// Number text the pages and the share pictures both use, so a picture can never print a different
// digit than the page. Plain module.

/** Fixed decimals, "n/a" for a missing or non-finite value (never 0). */
export const num = (v: number | null | undefined, d: number): string => (v === null || v === undefined || !Number.isFinite(v) ? "n/a" : v.toFixed(d));
