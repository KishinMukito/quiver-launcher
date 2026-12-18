import { useEffect, useRef, useState, type CSSProperties } from "react";

/** The nearest ancestor that scrolls: the page's `main`, or a pane beside the library's sidebar. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const overflow = getComputedStyle(p).overflowY;
    if (overflow === "auto" || overflow === "scroll") return p;
  }
  return null;
}

/**
 * The way back, kept on the screen: first in a page's layer (App.tsx's .page-layer), it stays at the top of the window
 * while the page scrolls, and shows once the page's own Back link has scrolled out of sight (and not before, so the
 * page looks as it did where nothing has scrolled). It presses that link, so each page keeps its own way back and its
 * own words for it ("Back to Discover", "Back to results for …").
 *
 * Not while a controller or the keys are in use (data-navigating, as spatial.ts sets it): it's a pointer's, B and Escape go
 * back, and over the page it would hide the control the focus is on.
 *
 * A zero-height box that sticks, not a fixed one, so it needs no sums for the window's zoom or a page that's moving in.
 */
export function StickyBack({ shown = true }: { shown?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const [back, setBack] = useState<{ look: CSSProperties; press: () => void } | null>(null);
  const [inset, setInset] = useState({ top: 8, left: 0 });

  useEffect(() => {
    if (!shown) {
      setBack(null);
      return;
    }
    const layer = box.current?.parentElement;
    if (!layer) return;
    const scroller = scrollParent(layer);
    const scrollTarget: EventTarget = scroller ?? window;
    const syncInset = () => {
      // Sticky offsets count from inside the scroller's padding: its top edge is that much above 0.
      const style = scroller && getComputedStyle(scroller);
      const next = { top: 10 - (parseFloat(style?.paddingTop ?? "0") || 0), left: style && parseFloat(style.paddingLeft) > 0 ? 0 : -1 };
      setInset((was) => (was.top === next.top && was.left === next.left ? was : next));
    };
    let link: HTMLElement | null = null;
    let showing = false;
    const sync = () => {
      if (!link?.isConnected || layer.hidden) {
        if (showing) {
          showing = false;
          setBack(null);
        }
        return;
      }
      const r = link.getBoundingClientRect();
      const top = scroller ? scroller.getBoundingClientRect().top : 0;
      const outOfSight = r.height > 0 && r.bottom <= top;
      if (outOfSight === showing) return;
      showing = outOfSight;
      if (!outOfSight) return setBack(null);
      const to = link;
      // As the page's own link looks: its icons, words and letters (some pages' are in capitals, some beside an icon of where it goes).
      if (label.current) label.current.replaceChildren(...Array.from(to.childNodes, (node) => node.cloneNode(true)));
      const look = getComputedStyle(to);
      setBack({
        look: { textTransform: look.textTransform as CSSProperties["textTransform"], letterSpacing: look.letterSpacing, fontSize: look.fontSize, fontWeight: look.fontWeight },
        press: () => to.click(),
      });
    };
    const find = () => {
      if (link?.isConnected) return;
      const next = layer.querySelector<HTMLElement>(".back-link");
      if (next === link) return;
      link = next;
      showing = false;
      setBack(null);
      sync();
    };
    const onResize = () => {
      syncInset();
      sync();
    };
    syncInset();
    find();
    scrollTarget.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    // A page that draws its Back link after it loads, or swaps it (a failed page's, an app's after its data).
    const changes = new MutationObserver(find);
    changes.observe(layer, { childList: true, subtree: true });
    return () => {
      scrollTarget.removeEventListener("scroll", sync);
      window.removeEventListener("resize", onResize);
      changes.disconnect();
    };
  }, [shown]);

  return (
    <div ref={box} className="pointer-events-none sticky z-[8] h-0 [.tv-mode_&]:hidden [:root[data-navigating]_&]:hidden" style={{ top: inset.top }}>
      <button
        type="button"
        // A pointer's, as Back to top is: Tab and the d-pad have the page's own Back link, and B and Escape go back.
        tabIndex={-1}
        aria-hidden={back ? undefined : true}
        className={`sticky-back pointer-events-auto absolute top-0 inline-flex max-w-[min(90%,420px)] items-center gap-1.5 rounded-xl border border-line bg-raised/90 px-3 py-1.5 text-text-2 shadow-[0_4px_16px_rgb(0_0_0/0.22)] backdrop-blur-md transition-[opacity,translate,color] duration-150 hover:text-strong focus-visible:text-strong motion-reduce:transition-none ${
          back ? "translate-y-0 opacity-100" : "pointer-events-none invisible -translate-y-1 opacity-0"
        }`}
        style={{ left: inset.left < 0 ? "var(--gutter)" : 0, ...back?.look }}
        onClick={() => back?.press()}
      >
        <span ref={label} className="inline-flex items-center gap-1.5 truncate" />
      </button>
    </div>
  );
}
