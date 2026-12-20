import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { prefersReducedMotion } from "./useMotion";

// Lenis already honours the page's scroll-padding-top (see index.css), which
// keeps sections clear of the fixed navbar, so no extra offset is needed.
// Panels with their own scrolling keep the browser's normal scroll.
const OWN_SCROLL = ".modal-backdrop, .chat-panel, .document-text, .menu, .mmenu";

let lenis = null;

// Gentle, eased page scrolling for wheel, touch and in-page links.
// Visitors who ask for reduced motion keep the browser's own scrolling.
export function useSmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      autoRaf: true,
      anchors: true,
      allowNestedScroll: true,
      prevent: (node) => Boolean(node.closest?.(OWN_SCROLL)),
    });
    return () => {
      lenis?.destroy();
      lenis = null;
    };
  }, []);
}

// Scrolls to an element (or a selector such as "#results").
export function scrollToTarget(target) {
  const element = typeof target === "string" ? document.querySelector(target) : target;
  if (!element) return;
  if (lenis) {
    lenis.scrollTo(element);
  } else {
    element.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  }
}

// Pauses page scrolling while a full-screen layer (menu, dialog) is open.
export function setPageScrollLocked(locked) {
  if (!lenis) return;
  if (locked) lenis.stop();
  else lenis.start();
}
