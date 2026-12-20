import { useEffect, useLayoutEffect, useRef, useState } from "react";

// Elements that fade and rise into view as the visitor scrolls to them.
const REVEAL_SELECTOR = [
  ".upload-card",
  ".compare-card",
  ".results-head",
  ".document-summary",
  ".summary-card",
  ".risk-breakdown",
  ".breakdown-item",
  ".ai-review",
  ".ai-finding",
  ".clause-card",
  ".compare-result",
  ".change-list li",
].join(",");

// Elements styled by the page's own reveal classes: they only need "in" added.
const SELF_REVEAL = ".rv, .split";

const STAGGER_MS = 80;
const MAX_STAGGER_MS = 400;

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// Watches the page for elements worth animating and reveals each one the first
// time it scrolls into view. Siblings of the same kind come in one after another.
export function useScrollReveal() {
  // Runs before the first paint so nothing flashes before it is hidden.
  useLayoutEffect(() => {
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      document.documentElement.classList.add("no-motion");
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible", "in");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    // Tracked per run, so a remount (React's development double-run) observes again.
    const seen = new WeakSet();
    const prepare = (root) => {
      const own = root.matches?.(SELF_REVEAL) ? [root] : [];
      root.querySelectorAll?.(SELF_REVEAL).forEach((el) => own.push(el));
      own.forEach((el) => {
        if (seen.has(el) || el.classList.contains("in")) return;
        seen.add(el);
        observer.observe(el);
      });

      const found = root.matches?.(REVEAL_SELECTOR) ? [root] : [];
      root.querySelectorAll?.(REVEAL_SELECTOR).forEach((el) => found.push(el));
      found.forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        const siblings = Array.from(el.parentElement?.children || []).filter(
          (node) => node.className === el.className
        );
        const order = Math.max(0, siblings.indexOf(el));
        el.style.setProperty("--reveal-delay", `${Math.min(order * STAGGER_MS, MAX_STAGGER_MS)}ms`);
        el.classList.add("reveal");
        observer.observe(el);
      });
    };

    prepare(document.body);
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => node.nodeType === 1 && prepare(node)));
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      mutations.disconnect();
      observer.disconnect();
    };
  }, []);
}

// Adds a class to the page once it has scrolled, so the navbar can lift off it.
export function useScrolled(offset = 8) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > offset);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [offset]);
  return scrolled;
}

// Counts a number up from zero once, with an ease-out curve.
export function useCountUp(target, duration = 1100) {
  const [value, setValue] = useState(0);
  const frame = useRef(0);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    if (reduced) return undefined;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [target, duration, reduced]);

  return reduced ? target : value;
}
