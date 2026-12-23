"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ShareButton } from "@/components/share/ShareButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LogoMark } from "@/components/shell/Logo";
import { parseAt } from "@/lib/geo";
import { SUITE, stormwatchIdfUrl } from "@/lib/suite";

// The bar every page sits under. Left: the OpenIDF mark and the suite switcher (Stormwatch | OpenIDF,
// the same switcher sits in Stormwatch's bar). Then the pages of this app; on phones they drop to a
// second row so nothing needs a menu. Right: the theme switcher, on every viewport.

export const NAV: { href: string; label: string; short: string }[] = [
  { href: "/find", label: "Place", short: "Place" },
  { href: "/metro-vancouver", label: "Metro Vancouver", short: "Metro" },
  { href: "/compare", label: "Compare", short: "Compare" },
  { href: "/design-storm", label: "Design storm", short: "Storm" },
  { href: "/about", label: "About", short: "About" },
];

function isActive(href: string, pathname: string): boolean {
  if (href === "/find") return pathname === "/find" || pathname.startsWith("/station/") || pathname.startsWith("/stations");
  return pathname === href || pathname.startsWith(`${href}/`);
}

function PageLinks({ pathname, className }: { pathname: string; className: string }) {
  return (
    <>
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={isActive(n.href, pathname) ? "page" : undefined} className={className}>
          <span className="hidden sm:inline">{n.label}</span>
          <span className="sm:hidden">{n.short}</span>
        </Link>
      ))}
    </>
  );
}

/** The suite switcher. The Stormwatch entry carries the place (?at=) or station you are looking at. */
function SuiteLinks({ stormwatchHref }: { stormwatchHref?: string }) {
  return (
    <>
      {SUITE.map((a) => (
        <a
          key={a.id}
          href={a.id === "stormwatch" && stormwatchHref ? stormwatchHref : a.href}
          title={a.about}
          aria-current={a.id === "openidf" ? "true" : undefined}
        >
          {a.name}
        </a>
      ))}
    </>
  );
}

function SuiteLinksWithPlace() {
  const sp = useSearchParams();
  const pathname = usePathname() ?? "/";
  const at = parseAt(sp.get("at"));
  const station = /^\/station\/([A-Za-z0-9]{3,12})$/.exec(pathname)?.[1];
  return <SuiteLinks stormwatchHref={at || station ? stormwatchIdfUrl({ lat: at?.lat, lon: at?.lon, station }) : undefined} />;
}

export function TopBar() {
  const pathname = usePathname() ?? "/";
  // The home page is one simple picture with its own small header (components/home/Home.tsx).
  if (pathname === "/") return null;
  return (
    <>
      <header data-shell="topbar" className="sw-topbar">
        <Link href="/" className="sw-brand" aria-label="OpenIDF home">
          <LogoMark size={22} />
          <span className="hidden text-[15px] font-semibold tracking-tight min-[400px]:inline">OpenIDF</span>
        </Link>
        <nav aria-label="Suite" className="oi-suite">
          <Suspense fallback={<SuiteLinks />}>
            <SuiteLinksWithPlace />
          </Suspense>
        </nav>
        <nav aria-label="Pages" className="ml-2 hidden h-full min-w-0 items-center md:flex">
          <PageLinks pathname={pathname} className="sw-navlink" />
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <ShareButton variant="bar" />
          <ThemeToggle />
        </div>
      </header>
      <nav aria-label="Pages" className="oi-nav-row">
        <div className="sw-tabs w-full">
          <PageLinks pathname={pathname} className="sw-tab" />
        </div>
      </nav>
    </>
  );
}
