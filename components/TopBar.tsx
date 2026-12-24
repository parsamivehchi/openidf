"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SyntheticEvent } from "react";
import { ArrowLeftRight, Menu } from "lucide-react";
import { ShareButton } from "@/components/share/ShareButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LogoMark } from "@/components/shell/Logo";
import { parseAt } from "@/lib/geo";
import { SUITE, stormwatchIdfUrl } from "@/lib/suite";

// The bar every page sits under. Left: the OpenIDF mark and one chip that switches to Stormwatch. Then
// the pages of this app; under 720 px they fold into a menu. Right: share and the theme switcher.

export const NAV: { href: string; label: string }[] = [
  { href: "/find", label: "Place" },
  { href: "/metro-vancouver", label: "Metro Vancouver" },
  { href: "/compare", label: "Compare" },
  { href: "/design-storm", label: "Design storm" },
  { href: "/about", label: "About" },
];

function isActive(href: string, pathname: string): boolean {
  if (href === "/find") return pathname === "/find" || pathname.startsWith("/station/") || pathname.startsWith("/stations");
  return pathname === href || pathname.startsWith(`${href}/`);
}

function PageLinks({ pathname, className, onPick }: { pathname: string; className?: string; onPick?: () => void }) {
  return (
    <>
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={isActive(n.href, pathname) ? "page" : undefined} className={className} onClick={onPick}>
          {n.label}
        </Link>
      ))}
    </>
  );
}

/**
 * The switch to the other app of the suite. It carries the station (from the path) or the place (?at=)
 * you are looking at. The place is read as the link is pressed or focused: reading the query while
 * rendering would make station pages send part of themselves hidden.
 */
function Switch({ className = "sw-switch" }: { className?: string }) {
  const station = /^\/station\/([A-Za-z0-9]{3,12})$/.exec(usePathname() ?? "/")?.[1];
  const other = SUITE.find((a) => a.id === "stormwatch");
  if (!other) return null;
  const to = (query = "") => {
    const at = parseAt(new URLSearchParams(query).get("at"));
    return at || station ? stormwatchIdfUrl({ lat: at?.lat, lon: at?.lon, station }) : other.href;
  };
  const fresh = (e: SyntheticEvent<HTMLAnchorElement>) => {
    e.currentTarget.href = to(window.location.search);
  };
  return (
    <a className={className} href={to()} title={other.about} onPointerDown={fresh} onFocus={fresh} onClick={fresh}>
      {other.name}
      <ArrowLeftRight size={13} aria-hidden />
    </a>
  );
}

export function TopBar() {
  const pathname = usePathname() ?? "/";
  // The home page is one simple picture with its own small header (components/home/Home.tsx).
  if (pathname === "/") return null;
  return (
    <header data-shell="topbar" className="sw-topbar">
      <Link href="/" className="sw-brand" aria-label="OpenIDF home">
        <LogoMark size={26} />
        <span>OpenIDF</span>
      </Link>
      <Switch />
      <nav aria-label="Pages" className="sw-navrow">
        <PageLinks pathname={pathname} className="sw-navlink" />
      </nav>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <ShareButton variant="bar" />
        <ThemeToggle />
        <button type="button" className="sw-icon-btn sw-menubtn" popoverTarget="oi-menu" aria-label="Pages">
          <Menu size={18} aria-hidden />
        </button>
      </div>
      <nav id="oi-menu" popover="auto" aria-label="Pages" className="sw-menu">
        <PageLinks pathname={pathname} onPick={() => document.getElementById("oi-menu")?.hidePopover()} />
        {/* On the narrowest phones the chip has no room beside the name, so the other app is here. */}
        <Switch className="sw-menu-switch" />
      </nav>
    </header>
  );
}
