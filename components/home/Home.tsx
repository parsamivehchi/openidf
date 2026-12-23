import Link from "next/link";
import { Geist } from "next/font/google";
import { ArrowRight } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LogoMark } from "@/components/shell/Logo";
import { homePicture } from "@/lib/home/curves";
import { BRAND, SUB, TITLE } from "@/lib/home/preview";
import { NOT_DESIGN_VALUE, STORMWATCH_BASE } from "@/lib/suite";

// The home page: the link preview (app/opengraph-image.tsx) as a real page, with one button that opens
// the app. Server rendered, one real station's published curves, nothing to load and nothing to wait for.

const geist = Geist({ subsets: ["latin"], weight: ["400", "500"], display: "swap" });

const PARTS = [
  { href: "/stations", label: "Stations", tone: "a" },
  { href: "/metro-vancouver", label: "Zones", tone: "b" },
  { href: "/compare", label: "Compare", tone: "c" },
  { href: "/design-storm", label: "Design storms", tone: "d" },
] as const;

const W = 372;
const H = 316;
const PAD = { l: 32, r: 54, t: 10, b: 30 };

export function Home() {
  const pic = homePicture(W, H, PAD);
  const ends = [pic.curves[0], pic.curves[pic.curves.length - 1]];
  return (
    <div className={`oi-home ${geist.className}`}>
      <header className="oi-home-bar">
        <a className="oi-home-link" href={`${STORMWATCH_BASE}/`}>
          Stormwatch
        </a>
        <ThemeToggle />
      </header>

      <div className="oi-home-grid">
        <div className="oi-home-text">
          <p className="oi-home-brand">
            <LogoMark size={56} className="oi-home-mark" />
            <span>
              <span className="oi-home-name">{BRAND.name}</span>
              <span className="oi-home-sub">{BRAND.sub}</span>
            </span>
          </p>
          <h1 className="oi-home-title">{TITLE.lines.join(" ")}</h1>
          <p className="oi-home-lede">{SUB.lines.join(" ")}</p>
          <p className="oi-home-go">
            <Link href="/find" className="oi-home-button">
              Open the app
              <ArrowRight size={18} aria-hidden />
            </Link>
          </p>
          <ul className="oi-home-chips" aria-label="Parts of the app">
            {PARTS.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="oi-home-chip" data-tone={p.tone}>
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <figure className="oi-home-card">
          <div className="oi-home-cardhead" aria-hidden>
            <span>Rain, mm/h</span>
            <span>2 to 200 years</span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Rainfall intensity by duration at ${pic.station}, seven curves from the 2 year to the 200 year return period. The 100 year value is ${pic.rate5minMmH} mm/h for 5 minutes, and ${pic.depth24hMm} mm falls in 24 hours.`} className="oi-home-chart">
            {pic.guides.map((g) => (
              <g key={g.label}>
                <line x1={PAD.l} x2={W - PAD.r} y1={g.y} y2={g.y} className="oi-home-guide" />
                <text x="0" y={g.y + 4}>
                  {g.label}
                </text>
              </g>
            ))}
            {pic.curves.map((c, i) => (
              <path key={c.years} d={c.d} pathLength={1} className="oi-home-curve" data-step={i} />
            ))}
            {ends.map((c) => (
              <text key={c.years} x={W - PAD.r + 6} y={c.points[c.points.length - 1][1] + 4} className="oi-home-end">
                {c.years} y
              </text>
            ))}
            <text x={PAD.l} y={H - 4}>
              5 min
            </text>
            <text x={W - PAD.r} y={H - 4} textAnchor="end">
              24 h
            </text>
          </svg>
          <figcaption>
            <Link href={`/station/${pic.stationId}`} className="oi-home-link">
              {pic.station}
            </Link>
            , ECCC version {pic.version}. {NOT_DESIGN_VALUE}
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
