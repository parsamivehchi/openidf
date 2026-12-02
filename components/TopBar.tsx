"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LogoMark } from "@/components/shell/Logo";
import { SUITE } from "@/lib/suite";

// The bar every page sits under. Left: the OpenIDF mark and the suite switcher (Stormwatch | OpenIDF,
// the same switcher sits in Stormwatch's bar). Then the pages of this app; on phones they drop to a
// second row so nothing needs a menu. Right: the theme switcher, on every viewport.

export const NAV: { href: string; label: string; short: string }[] = [
  { href: "/", label: "Find a place", short: "Place" },
  { href: "/metro-vancouver", label: "Metro Vancouver", short: "Metro Van" },
  { href: "/compare", label: "Compare", short: "Compare" },
  { href: "/design-storm", label: "Design storm", short: "Storm" },
  { href: "/about", label: "About", short: "About" },
];

function isActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/" || pathname.startsWith("/station/");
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

export function TopBar() {
  const pathname = usePathname() ?? "/";
  return (
    <>
      <header data-shell="topbar" className="sw-topbar">
        <Link href="/" className="sw-brand" aria-label="OpenIDF, find a place">
          <LogoMark size={26} />
          <span className="text-[15px] font-semibold tracking-tight">OpenIDF</span>
        </Link>
        <nav aria-label="Suite" className="oi-suite">
          {SUITE.map((a) => (
            <a key={a.id} href={a.href} title={a.about} aria-current={a.id === "openidf" ? "true" : undefined}>
              {a.name}
            </a>
          ))}
        </nav>
        <nav aria-label="Pages" className="ml-2 hidden h-full min-w-0 items-center md:flex">
          <PageLinks pathname={pathname} className="sw-navlink" />
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1">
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
