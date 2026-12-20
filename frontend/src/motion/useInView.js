import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "./useMotion";

// Reports once that an element has scrolled into view, for animations that
// need to start in JavaScript (counters, gauges).
export function useInView(threshold = 0.25) {
  const ref = useRef(null);
  const [inView, setInView] = useState(
    () => prefersReducedMotion() || typeof IntersectionObserver === "undefined"
  );

  useEffect(() => {
    if (inView || !ref.current) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [inView, threshold]);

  return [ref, inView];
}
