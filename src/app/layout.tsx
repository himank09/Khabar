import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { Header } from "@/components/Header";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
const display = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Khabar: news, deduplicated", template: "%s · Khabar" },
  description: "India-first, trust-first news. One card per story, summarised by AI, with every outlet and X post linked and a verification meter.",
  openGraph: { title: "Khabar", description: "News, deduplicated. Every claim linked.", type: "website" },
};

export const viewport: Viewport = { themeColor: "#07060c" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${mono.variable} ${display.variable}`}>
      <body className="min-h-dvh">
        <div className="liquid" aria-hidden><i /><i /><i /></div>
        <Suspense fallback={<div className="h-16" />}>
          <Header />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
