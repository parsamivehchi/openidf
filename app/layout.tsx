import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./openidf.css";
import { Footer } from "@/components/Footer";
import { TopBar } from "@/components/TopBar";
import { ShareProvider } from "@/components/share/ShareProvider";
import { ThemeSync } from "@/components/shell/ThemeSync";
import { BASE_PATH } from "@/lib/base";
import { bootScript } from "@/lib/settings";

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
    { media: "(prefers-color-scheme: light)", color: "#faf9f6" },
    { media: "(prefers-color-scheme: dark)", color: "#121a22" },
  ],
};

// Same typefaces as Stormwatch: one sans for words, one mono for every number, unit and station id.
const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full`} suppressHydrationWarning>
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
          <main id="main" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto">
            {children}
            <Footer />
          </main>
        </ShareProvider>
        <ThemeSync />
      </body>
    </html>
  );
}
