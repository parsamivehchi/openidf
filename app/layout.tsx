import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import "./openidf.css";
import { Footer } from "@/components/Footer";
import { TopBar } from "@/components/TopBar";
import { ShareProvider } from "@/components/share/ShareProvider";
import { ThemeSync } from "@/components/shell/ThemeSync";
import { BASE_PATH } from "@/lib/base";
import { bootScript } from "@/lib/settings";

// One family on every page, the variable file, wired as in Stormwatch.
const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"], display: "swap" });

const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://mivehchi.app";
const DESCRIPTION =
  "Open source rainfall intensity-duration-frequency curves for Canada: the official ECCC stations and the 2025 Metro Vancouver regional curves, side by side.";

export const metadata: Metadata = {
  metadataBase: new URL(`${SITE_ORIGIN}${BASE_PATH}`),
  title: { default: "OpenIDF: rainfall IDF curves for Canada", template: "%s | OpenIDF" },
  description: DESCRIPTION,
  applicationName: "OpenIDF",
  openGraph: { type: "website", siteName: "OpenIDF", title: "OpenIDF", description: DESCRIPTION, locale: "en_CA" },
  twitter: { card: "summary_large_image", title: "OpenIDF", description: DESCRIPTION },
  formatDetection: { telephone: false, address: false, email: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#121820" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} h-full`} suppressHydrationWarning>
      <head>
        {/* Applies the saved theme before first paint, so the page never flashes. */}
        <script dangerouslySetInnerHTML={{ __html: bootScript() }} />
      </head>
      <body className="flex h-full flex-col">
        <a href="#main" className="sw-skip">
          Skip to content
        </a>
        <ShareProvider>
          <TopBar />
          <main id="main" tabIndex={-1} className="relative min-h-0 flex-1 overflow-y-auto">
            {children}
            <Footer />
          </main>
        </ShareProvider>
        <ThemeSync />
      </body>
    </html>
  );
}
