import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Khabar: news, deduplicated", template: "%s · Khabar" },
  description: "India-first, trust-first news. One card per story, summarised by AI, with every outlet and X post linked and a verification meter.",
  openGraph: { title: "Khabar", description: "News, deduplicated. Every claim linked.", type: "website" },
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fbfaf8" }, { media: "(prefers-color-scheme: dark)", color: "#0f0f11" }],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <Suspense fallback={<div className="h-16 border-b border-line" />}>
          <Header />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
