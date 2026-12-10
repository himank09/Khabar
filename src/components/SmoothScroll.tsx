"use client";
import Lenis from "lenis";
import { useEffect } from "react";

/** Inertial smooth scrolling (Lenis). Off when the reader asks for reduced motion, in the OS or in our panel. */
export function SmoothScroll() {
  useEffect(() => {
    let lenis: Lenis | null = null;
    let raf = 0;
    const start = () => {
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-motion");
      if (reduce || lenis) return;
      lenis = new Lenis({ duration: 1.05, easing: (t) => 1 - Math.pow(1 - t, 4), touchMultiplier: 1.4, anchors: true });
      const loop = (t: number) => { lenis?.raf(t); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    };
    const stop = () => { cancelAnimationFrame(raf); lenis?.destroy(); lenis = null; };
    const sync = () => { stop(); start(); };
    start();
    window.addEventListener("kh-a11y", sync);
    // Modal dialogs must scroll on their own.
    const pause = () => (document.querySelector("dialog[open]") ? lenis?.stop() : lenis?.start());
    const mo = new MutationObserver(pause);
    mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
    return () => { stop(); mo.disconnect(); window.removeEventListener("kh-a11y", sync); };
  }, []);
  return null;
}
