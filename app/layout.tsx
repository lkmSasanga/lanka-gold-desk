import type { Metadata } from "next";
import { Cormorant_Garamond, Outfit } from "next/font/google";
import "./globals.css";

const display = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const sans = Outfit({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Gold desk · LKR 22K & 24K analytics",
  description:
    "Analyse Sri Lanka gold prices in LKR: trends, volatility, spreads, and heuristic timing context.",
  openGraph: {
    title: "Gold desk · LKR 22K & 24K analytics",
    description: "Open-source analytics for Sri Lankan 22K and 24K gold prices.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${sans.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full bg-zinc-950 font-sans text-zinc-200">{children}</body>
    </html>
  );
}
