"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { learn, track } from "@/lib/client";

/** Page views + dwell time. Dwell counts only while the tab is visible. */
export function Tracker({ clusterId, category, tags }: { clusterId?: number; category?: string; tags?: string[] }) {
  const path = usePathname();
  useEffect(() => {
    if (path.startsWith("/admin")) return;
    if (!clusterId) track({ type: "page_view" });
    else track({ type: "story_view", cluster_id: clusterId, meta: { category } });
    let visibleSince = document.visibilityState === "visible" ? Date.now() : 0;
    let total = 0, maxScroll = 0;
    const onVis = () => {
      if (document.visibilityState === "visible") visibleSince = Date.now();
      else if (visibleSince) { total += Date.now() - visibleSince; visibleSince = 0; }
    };
    const onScroll = () => {
      const h = document.documentElement;
      maxScroll = Math.max(maxScroll, Math.round(((h.scrollTop + innerHeight) / h.scrollHeight) * 100));
    };
    addEventListener("visibilitychange", onVis);
    addEventListener("scroll", onScroll, { passive: true });
    const end = () => {
      if (visibleSince) { total += Date.now() - visibleSince; visibleSince = Date.now(); }
      const sec = Math.round(total / 1000);
      total = 0;
      if (sec < 1) return;
      track({ type: "dwell", cluster_id: clusterId, value: Math.min(sec, 1800), meta: { scroll: maxScroll } }, true);
      if (clusterId && category) learn(category, tags ?? [], sec);
    };
    // heartbeat flush every 2 min so long reads still count if the tab is killed without hammering the DB
    const hb = setInterval(() => { if (document.visibilityState === "visible") end(); }, 120_000);
    addEventListener("pagehide", end);
    return () => { end(); clearInterval(hb); removeEventListener("visibilitychange", onVis); removeEventListener("scroll", onScroll); removeEventListener("pagehide", end); };
  }, [path, clusterId, category, tags]);
  return null;
}

export function OutLink({ href, clusterId, source, kind, children, className, style }: { href: string; clusterId: number; source: string; kind: string; children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} style={style}
      onClick={() => track({ type: "source_click", cluster_id: clusterId, target: source, meta: { kind, url: href } }, true)}>
      {children}
    </a>
  );
}
