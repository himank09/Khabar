"use client";
import { useEffect, useState } from "react";
import { useT } from "./I18n";

/** "Updated 4 min ago", from the last successful ingest, ticking every 30s. */
export function UpdatedAgo({ at, className = "" }: { at: string | null; className?: string }) {
  const t = useT();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const iv = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(iv); }, []);
  if (!at || now == null) return <span className={className} aria-hidden />;
  const min = Math.max(0, Math.round((now - new Date(at).getTime()) / 60000));
  const fresh = min <= 15;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs text-muted ${className}`}>
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${fresh ? "bg-[var(--t-ok)]" : "bg-[var(--t-dev)]"}`} />
      {t("updated")} {min < 1 ? t("justNow") : t("minAgo").replace("{n}", String(min))}
    </span>
  );
}
