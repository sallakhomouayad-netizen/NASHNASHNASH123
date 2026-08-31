import type { Metadata, Viewport } from "next";
import { Jost, Playfair_Display } from "next/font/google";
import "@/styles/site.css";

/**
 * Typography is wired through CSS variables only, so swapping in the real
 * Nash brand faces is a two-line change here plus the `@theme` block.
 */
const nashSerif = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-nash-serif",
  weight: ["400", "500", "600", "700"],
});

const nashSans = Jost({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-nash-sans",
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Menu — Nash Artisanal Bakery",
    template: "%s — Nash Artisanal Bakery",
  },
  description: "Browse the current Nash Artisanal Bakery menu.",
  applicationName: "Nash Artisanal Bakery",
  keywords: ["Nash Artisanal Bakery", "bakery menu", "artisanal bakery"],
  authors: [{ name: "Nash Artisanal Bakery" }],
  openGraph: {
    type: "website",
    siteName: "Nash Artisanal Bakery",
    title: "Menu — Nash Artisanal Bakery",
    description: "Browse the current Nash Artisanal Bakery menu.",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Menu — Nash Artisanal Bakery",
    description: "Browse the current Nash Artisanal Bakery menu.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#fff4e3",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${nashSerif.variable} ${nashSans.variable} h-full antialiased`}
    >
      <head>
        {/* The wordmark is a CSS mask, so the browser only discovers it after
            stylesheet parsing — too late for a mark that has to be on screen at
            first paint. Preloading puts it in flight with the HTML. */}
        <link
          rel="preload"
          as="image"
          href="/brand/nash-logo.png"
          fetchPriority="high"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-full bg-cream font-sans text-ink">{children}</body>
    </html>
  );
}
