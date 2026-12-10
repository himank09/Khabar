"use client";
import { useRef, useState } from "react";
import { CoverArt } from "./CoverArt";

/**
 * A story picture inside a fixed-ratio frame (the frame's size comes from `className`, e.g. aspect-[3/2]).
 * - Cropping is top-biased (object-position 50% 25%) so faces survive.
 * - If the photo's shape is far from the frame's (a portrait in a landscape frame, a very wide strip), it is shown
 *   whole ("contain") over a blurred, darkened copy of itself instead of being cropped.
 * - Broken, tiny or placeholder images fall back to generated cover art, so a frame is never blank.
 */
export function Visual({ src, id, category, word, alt = "", className = "", eager = false, vt, ...rest }: {
  src: string | null; id: number; category: string; word?: string | null; alt?: string; className?: string; imgClassName?: string; eager?: boolean;
  /** view-transition name, so the picture can morph into the story page */
  vt?: string;
  "data-vt-img"?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const [fit, setFit] = useState<"cover" | "contain">("cover");
  const frame = useRef<HTMLDivElement>(null);
  const usable = src && /^https:\/\//.test(src) && !/(placeholder|default[-_]?image|blank\.gif|spacer|1x1|logo)/i.test(src);

  function onLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const i = e.currentTarget;
    if (i.naturalWidth < 120 || i.naturalHeight < 80) return setBroken(true);
    const f = frame.current;
    if (!f || !f.clientHeight) return;
    const ratio = i.naturalWidth / i.naturalHeight / (f.clientWidth / f.clientHeight);
    // Cropping more than ~35% of the picture would cut heads or text: letterbox it instead.
    if (ratio < 0.65 || ratio > 1.9) setFit("contain");
  }

  return (
    <div ref={frame} style={vt ? { viewTransitionName: vt } : undefined} data-vt-img={rest["data-vt-img"] ? "" : undefined}
      className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative "}overflow-hidden bg-[#171512] ${className}`}>
      <CoverArt id={id} category={category} word={word} label={usable && !broken ? "" : alt} className="absolute inset-0 h-full w-full" />
      {usable && !broken && (
        <>
          {fit === "contain" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" aria-hidden referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-2xl brightness-50" />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} referrerPolicy="no-referrer" loading={eager ? "eager" : "lazy"} decoding="async" fetchPriority={eager ? "high" : "auto"}
            onError={() => setBroken(true)} onLoad={onLoad}
            className={`absolute inset-0 h-full w-full ${fit === "contain" ? "object-contain" : "object-cover object-[50%_25%]"}`} />
        </>
      )}
    </div>
  );
}
