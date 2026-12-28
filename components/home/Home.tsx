import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LogoMark } from "@/components/shell/Logo";
import { HeroCurves } from "@/components/home/HeroCurves";
import file from "@/data/home/eccc-1108380.json";
import { homePicture, plotShares } from "@/lib/home/curves";
import { BRAND, SUB, TITLE } from "@/lib/home/preview";
import { NOT_DESIGN_VALUE, STORMWATCH_BASE } from "@/lib/suite";

// The home page: the link preview (app/opengraph-image.tsx) as a real page, with one button that opens
// the app. Server rendered, one real station's published curves, nothing to load and nothing to wait for.

const PARTS = [
  { href: "/stations", label: "Stations", tone: "a" },
  { href: "/metro-vancouver", label: "Zones", tone: "b" },
  { href: "/compare", label: "Compare", tone: "c" },
  { href: "/design-storm", label: "Design storms", tone: "d" },
] as const;

const W = 372;
const H = 256;
const PAD = { l: 32, r: 54, t: 10, b: 30 };

export function Home() {
  const pic = homePicture(W, H, PAD);
  return (
    <div className="oi-home">
      <header className="oi-home-bar">
        <a className="oi-home-link" href={STORMWATCH_BASE || "/"}>
          Stormwatch
        </a>
        <ThemeToggle />
      </header>

      <div className="oi-home-grid">
        <div className="oi-home-text">
          <p className="oi-home-brand">
            <LogoMark size={44} className="oi-home-mark" />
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

        <HeroCurves
          pic={pic}
          shares={plotShares(pic, PAD)}
          pad={PAD}
          minutes={file.durationsMin}
          returnPeriods={file.returnPeriods}
          rate={file.station.rate}
          depth={file.station.depth}
          label={`Rainfall intensity by duration at ${pic.station}, seven curves from the 2 year to the 200 year return period. The 100 year value is ${pic.rate5minMmH} mm/h for 5 minutes, and ${pic.depth24hMm} mm falls in 24 hours.`}
          note={NOT_DESIGN_VALUE}
        />
      </div>
    </div>
  );
}
