import Link from "next/link";
import { TABS } from "@/lib/tabs";

export function Tabs({ active }: { active: string }) {
  return (
    <nav className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
      {TABS.map((t) => (
        <Link key={t} href={t === "Top" ? "/" : `/?tab=${encodeURIComponent(t)}`} scroll={false}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm transition ${active === t ? "bg-fg text-bg" : "text-muted hover:bg-line hover:text-fg"}`}>
          {t === "For you" ? "✦ For you" : t === "Near you" ? "◎ Near you" : t}
        </Link>
      ))}
    </nav>
  );
}
