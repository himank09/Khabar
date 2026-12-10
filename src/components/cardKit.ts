"use client";
import { verification } from "@/lib/verify";

/** Name the clicked card's picture and headline so they morph into the story page (only the clicked one: names must be unique). */
export function morphFrom(e: React.MouseEvent<HTMLElement>, id: number) {
  const root = e.currentTarget.closest("[data-story]") ?? e.currentTarget;
  const img = root.querySelector<HTMLElement>("[data-vt-img]");
  const title = root.querySelector<HTMLElement>("[data-vt-title]");
  document.querySelectorAll<HTMLElement>("[data-vt-img],[data-vt-title]").forEach((el) => { el.style.viewTransitionName = ""; });
  if (img) img.style.viewTransitionName = `story-img-${id}`;
  if (title) title.style.viewTransitionName = `story-title-${id}`;
}

/** What Voice mode says for a card: trust, headline, first sentence of the summary. */
export function speakText(s: Parameters<typeof verification>[0], label: string, headline: string, tldr: string) {
  const score = s.trust ? `, trust ${s.trust.score}` : "";
  const first = (tldr.match(/^.*?[.!?।](\s|$)/)?.[0] ?? tldr).slice(0, 220);
  return `${label}${score}. ${headline}. ${first}`;
}
