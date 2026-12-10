"use client";
import { useState } from "react";
import { CoverArt } from "./CoverArt";

/** Story image with a generated cover-art fallback, so no card is ever blank (also covers broken hotlinks). */
export function Visual({ src, id, category, word, className = "", imgClassName = "", eager = false }: {
  src: string | null; id: number; category: string; word?: string | null; className?: string; imgClassName?: string; eager?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <div className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative "}overflow-hidden bg-card-solid ${className}`}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" referrerPolicy="no-referrer" loading={eager ? "eager" : "lazy"} decoding="async"
          onError={() => setBroken(true)} className={`absolute inset-0 h-full w-full object-cover ${imgClassName}`} />
      ) : (
        <CoverArt id={id} category={category} word={word} className={`absolute inset-0 h-full w-full ${imgClassName}`} />
      )}
    </div>
  );
}
