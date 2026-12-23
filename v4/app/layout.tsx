import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Inter } from "next/font/google";
import { PageTransitionProvider } from "@/components/interface/PageTransition";
import "@/styles/globals.css";

const headingFont = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-heading",
});

const bodyFont = Inter({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-body",
});

const SITE_URL = "https://v4.barthkosi.com";
const SITE_NAME = "Barth Kosi";
const SITE_DESCRIPTION =
  "Barth is a design engineer crafting fluid interfaces and digital products.";
const SITE_OG_IMAGE = "https://cdn.barthkosi.com/cover.png";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: SITE_OG_IMAGE,
        width: 1200,
        height: 631,
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [SITE_OG_IMAGE],
  },
  icons: {
    icon: [
      {
        url: "/favicon-light-16x16.png",
        type: "image/png",
        sizes: "16x16",
      },
      {
        url: "/favicon-light-32x32.png",
        type: "image/png",
        sizes: "32x32",
      },
      {
        url: "/favicon-light-48x48.png",
        type: "image/png",
        sizes: "48x48",
      },
      {
        url: "/favicon-light-192x192.png",
        type: "image/png",
        sizes: "192x192",
      },
      {
        url: "/favicon.ico",
        type: "image/x-icon",
      },
    ],
    apple: [
      {
        url: "/apple-touch-icon.png",
        type: "image/png",
        sizes: "180x180",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F5F5F5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${headingFont.variable} ${bodyFont.variable}`}
    >
      <body className="antialiased">
        <PageTransitionProvider>
          <div id="app-scroll" className="app-scroll">
            {children}
          </div>
        </PageTransitionProvider>
      </body>
    </html>
  );
}
