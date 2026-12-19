// A row's side-to-side scroll, snappier than the browser's own smooth scroll: quick to start, easing gently into place
// (ease-out quint). A second slide while one runs carries on from where the first was going and preserves the element's
// original scrollSnapType.

const GLIDE_MS = 380;
const ease = (p: number) => 1 - (1 - p) ** 5;
const gliding = new WeakMap<HTMLElement, { to: number; frame: number; snap: string }>();

export function glideBy(el: HTMLElement, by: number) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return el.scrollBy({ left: by, behavior: "auto" });
  const prior = gliding.get(el);
  if (prior) cancelAnimationFrame(prior.frame);
  const from = el.scrollLeft;
  const to = Math.max(0, Math.min(el.scrollWidth - el.clientWidth, (prior?.to ?? from) + by));
  // Preserve the original scrollSnapType across overlapping glides so it is always restored accurately.
  const snap = prior ? prior.snap : el.style.scrollSnapType;
  el.style.scrollSnapType = "none";
  const start = performance.now();
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / GLIDE_MS);
    el.scrollLeft = from + (to - from) * ease(p);
    if (p < 1) gliding.set(el, { to, frame: requestAnimationFrame(step), snap });
    else {
      gliding.delete(el);
      el.style.scrollSnapType = snap;
    }
  };
  gliding.set(el, { to, frame: requestAnimationFrame(step), snap });
}
