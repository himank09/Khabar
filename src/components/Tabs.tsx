"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { TABS } from "@/lib/tabs";
import { theme } from "@/lib/theme";
import { applyTheme } from "./ThemeSync";

/** Category tabs with a liquid pill that morphs between tabs and takes on each section's colour. */
export function Tabs({ active }: { active: string }) {
  return (
    <nav className="no-scrollbar glass -mx-1 flex gap-1 overflow-x-auto rounded-full p-1">
      {TABS.map((t) => {
        const on = active === t;
        const th = theme(t);
        return (
          <Link key={t} href={t === "Top" ? "/" : `/?tab=${encodeURIComponent(t)}`} scroll={false}
            onClick={() => applyTheme(t)}
            className={`relative shrink-0 rounded-full px-3.5 py-1.5 text-sm transition-colors ${on ? "text-[#07060c] font-semibold" : "text-muted hover:text-fg"}`}>
            {on && (
              <motion.span layoutId="tab-pill" className="absolute inset-0 -z-0 rounded-full"
                style={{ background: `linear-gradient(100deg, ${th.a}, ${th.b})`, boxShadow: `0 0 22px -6px ${th.a}` }}
                transition={{ type: "spring", stiffness: 420, damping: 34 }} />
            )}
            <span className="relative z-10">{t === "For you" ? "✦ For you" : t === "Near you" ? "◎ Near you" : t}</span>
          </Link>
        );
      })}
    </nav>
  );
}
