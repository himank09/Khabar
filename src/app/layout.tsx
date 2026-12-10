import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import {
  Geist, Geist_Mono, Instrument_Serif, Atkinson_Hyperlegible,
  Noto_Sans_Devanagari, Noto_Sans_Bengali, Noto_Sans_Tamil, Noto_Sans_Telugu, Noto_Sans_Gujarati, Noto_Sans_Kannada,
  Noto_Sans_Malayalam, Noto_Sans_Gurmukhi, Noto_Nastaliq_Urdu, Noto_Sans_Arabic, Noto_Sans_SC, Noto_Sans_JP,
} from "next/font/google";
import { Header } from "@/components/Header";
import { I18nProvider } from "@/components/I18n";
import { A11yPanel, A11Y_BOOT } from "@/components/A11yPanel";
import { serverT } from "@/lib/i18n-server";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
const display = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-display", display: "swap" });
const a11y = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-a11y", display: "swap", preload: false });

// Script fonts are never preloaded: each one is only fetched when characters of its script appear on the page.
const deva = Noto_Sans_Devanagari({ display: "swap", preload: false, variable: "--font-deva" });
const beng = Noto_Sans_Bengali({ display: "swap", preload: false, variable: "--font-beng" });
const taml = Noto_Sans_Tamil({ display: "swap", preload: false, variable: "--font-taml" });
const telu = Noto_Sans_Telugu({ display: "swap", preload: false, variable: "--font-telu" });
const gujr = Noto_Sans_Gujarati({ display: "swap", preload: false, variable: "--font-gujr" });
const knda = Noto_Sans_Kannada({ display: "swap", preload: false, variable: "--font-knda" });
const mlym = Noto_Sans_Malayalam({ display: "swap", preload: false, variable: "--font-mlym" });
const guru = Noto_Sans_Gurmukhi({ display: "swap", preload: false, variable: "--font-guru" });
const urdu = Noto_Nastaliq_Urdu({ display: "swap", preload: false, variable: "--font-urdu" });
const arab = Noto_Sans_Arabic({ display: "swap", preload: false, variable: "--font-arab" });
const hans = Noto_Sans_SC({ display: "swap", preload: false, weight: ["400", "600"], variable: "--font-hans" });
const jpan = Noto_Sans_JP({ display: "swap", preload: false, weight: ["400", "600"], variable: "--font-jpan" });
const fonts = [geist, mono, display, a11y, deva, beng, taml, telu, gujr, knda, mlym, guru, urdu, arab, hans, jpan].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: { default: "Khabar: news, deduplicated", template: "%s · Khabar" },
  description: "India-first, trust-first news in 17 languages. One card per story, summarised by AI, with every outlet and X post linked and a verification meter.",
  openGraph: { title: "Khabar", description: "News, deduplicated. Every claim linked.", type: "website" },
};

export const viewport: Viewport = { themeColor: "#0c0b0a" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { lang, dict, t } = await serverT();
  return (
    <html lang={lang.code} dir={lang.dir} className={fonts} suppressHydrationWarning>
      <head>
        {/* Apply saved accessibility settings before first paint, so there is no flash. */}
        <script dangerouslySetInnerHTML={{ __html: A11Y_BOOT }} />
      </head>
      <body className="min-h-dvh">
        <a href="#main" className="skip-link">{t("skip")}</a>
        <div className="liquid" aria-hidden><i /><i /><i /></div>
        <I18nProvider lang={lang} dict={dict}>
          <Suspense fallback={<div className="h-16" />}>
            <Header />
          </Suspense>
          {children}
          <A11yPanel />
        </I18nProvider>
      </body>
    </html>
  );
}
