"use client";
import { useEffect, useRef, useState } from "react";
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
  const img = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  // pictures we found ourselves are labelled, so an illustration is never mistaken for a news photo
  const credit = src?.includes("image.pollinations.ai") ? "AI illustration" : src?.includes("upload.wikimedia.org") ? "Image: Wikimedia Commons" : null;
  const usable = src && /^https:\/\//.test(src) && !/(placeholder|default[-_]?image|blank\.gif|spacer|1x1|logo)/i.test(src);

  // The picture may finish (or fail) loading before React hydrates and attaches onLoad/onError: check once on mount.
  useEffect(() => {
    const i = img.current;
    if (!i || !i.complete) return;
    if (!i.naturalWidth) setBroken(true); else { check(i); setLoaded(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onLoad(e: React.SyntheticEvent<HTMLImageElement>) { check(e.currentTarget); setLoaded(true); }

  function check(i: HTMLImageElement) {
    if (i.naturalWidth < 120 || i.naturalHeight < 80) return setBroken(true);
    const f = frame.current;
    if (!f || !f.clientHeight) return;
    const ratio = i.naturalWidth / i.naturalHeight / (f.clientWidth / f.clientHeight);
    // Cropping more than ~35% of the picture would cut heads or text: letterbox it instead.
    if (ratio < 0.65 || ratio > 1.9) setFit("contain");
  }

  return (
    <div ref={frame} style={vt ? { viewTransitionName: vt } : undefined} data-vt-img={rest["data-vt-img"] ? "" : undefined}
      className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative "}overflow-hidden bg-[var(--card-solid)] ${className}`}>
      <CoverArt id={id} category={category} word={word} label={usable && !broken ? "" : alt} className="absolute inset-0 h-full w-full" />
      {usable && !broken && (
        <>
          {fit === "contain" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" aria-hidden referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-2xl brightness-50" />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={img} src={src} alt={alt} referrerPolicy="no-referrer" loading={eager ? "eager" : "lazy"} decoding="async" fetchPriority={eager ? "high" : "auto"}
            onError={() => setBroken(true)} onLoad={onLoad}
            className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"} ${fit === "contain" ? "object-contain" : "object-cover object-[50%_25%]"}`} />
          {credit && loaded && <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-medium tracking-wide text-white">{credit}</span>}
        </>
      )}
    </div>
  );
}
