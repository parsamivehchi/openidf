"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeftRight, Menu } from "lucide-react";
import { ShareButton } from "@/components/share/ShareButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LogoMark } from "@/components/shell/Logo";
import { parseAt } from "@/lib/geo";
import { SUITE, stormwatchIdfUrl } from "@/lib/suite";

// The bar every page sits under. Left: the OpenIDF mark and one chip that switches to Stormwatch. Then
// the pages of this app; under 1000 px they fold into a menu. Right: share and the theme switcher.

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

/** The switch to the other app of the suite. */
function Switch({ href, className = "sw-switch" }: { href?: string; className?: string }) {
  const other = SUITE.find((a) => a.id === "stormwatch");
  if (!other) return null;
  return (
    <a className={className} href={href ?? other.href} title={other.about}>
      {other.name}
      <ArrowLeftRight size={13} aria-hidden />
    </a>
  );
}

/** The chip carries the place (?at=) or station you are looking at. */
function SwitchWithPlace({ className }: { className?: string }) {
  const sp = useSearchParams();
  const pathname = usePathname() ?? "/";
  const at = parseAt(sp.get("at"));
  const station = /^\/station\/([A-Za-z0-9]{3,12})$/.exec(pathname)?.[1];
  return <Switch className={className} href={at || station ? stormwatchIdfUrl({ lat: at?.lat, lon: at?.lon, station }) : undefined} />;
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
      <Suspense fallback={<Switch />}>
        <SwitchWithPlace />
      </Suspense>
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
        <Suspense fallback={<Switch className="sw-menu-switch" />}>
          <SwitchWithPlace className="sw-menu-switch" />
        </Suspense>
      </nav>
    </header>
  );
}
