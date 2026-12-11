"use client";
import { startTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "./I18n";
import { locateMe, saveLocation } from "./location";

/** On Near you: says where the stories are for, and lets the reader switch to their exact location or another city. */
export function NearPrompt({ place, approximate }: { place: string | null; approximate: boolean }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true); setErr("");
    try {
      const p = await locateMe();
      saveLocation(p, "gps");
      startTransition(() => router.refresh());
    } catch (e) {
      setErr((e as { code?: number }).code === 1 ? t("locDenied") : t("locFailed"));
    } finally { setBusy(false); }
  }
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2 rounded-[20px] bg-[var(--s1)] px-4 py-3 text-sm">
      <span className="text-muted">{approximate ? t("locApprox") : place ? t("locSaved") : ""}</span>
      {approximate && (
        <button type="button" onClick={go} disabled={busy} className="state inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 font-semibold text-[var(--on-accent)] disabled:opacity-60">
          <span aria-hidden>◎</span>{busy ? t("locFinding") : t("locUseExact")}
        </button>
      )}
      <a href="/#weather" className="text-accent underline underline-offset-2">{t("changeLocation")}</a>
      {err && <span role="alert" className="basis-full text-[var(--t-false)]">{err}</span>}
    </div>
  );
}
