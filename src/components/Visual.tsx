"use client";
import { useState } from "react";
import { CoverArt } from "./CoverArt";

/**
 * Story image with a generated cover-art fallback, so a card is never blank. Falls back when the image
 * fails to load (blocked hotlinks) or turns out to be a tiny tracking pixel / placeholder.
 */
export function Visual({ src, id, category, word, alt = "", className = "", imgClassName = "", eager = false }: {
  src: string | null; id: number; category: string; word?: string | null; alt?: string; className?: string; imgClassName?: string; eager?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const usable = src && /^https:\/\//.test(src) && !/(placeholder|default[-_]?image|blank\.gif|spacer|1x1|logo)/i.test(src);
  return (
    <div className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative "}overflow-hidden bg-card-solid ${className}`}>
      <CoverArt id={id} category={category} word={word} label={alt} className={`absolute inset-0 h-full w-full ${imgClassName}`} />
      {usable && !broken && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} referrerPolicy="no-referrer" loading={eager ? "eager" : "lazy"} decoding="async"
          onError={() => setBroken(true)}
          onLoad={(e) => { const i = e.currentTarget; if (i.naturalWidth < 120 || i.naturalHeight < 80) setBroken(true); }}
          className={`absolute inset-0 h-full w-full object-cover ${imgClassName}`} />
      )}
    </div>
  );
}
