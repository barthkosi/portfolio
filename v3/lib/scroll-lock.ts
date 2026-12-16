const ALLOW_SCROLL_SELECTOR = "[data-allow-scroll]";

let lockCount = 0;
let releaseLock: (() => void) | null = null;

/**
 * Locks root document scroll and returns an unlock function.
 * Reference-counted so the nav sheet and the image lightbox can overlap.
 * Scroll position is preserved: iOS 26 paints under the bars only when the
 * document itself is the scroller, so locks must not retarget that scroller.
 */
export function lockDocumentScroll(): () => void {
  if (typeof document === "undefined") {
    return () => {};
  }

  lockCount += 1;
  if (lockCount === 1) {
    const root = document.documentElement;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const previousOverflow = root.style.overflow;
    const previousPaddingRight = root.style.paddingRight;
    const gutterBefore = window.innerWidth - root.clientWidth;

    root.dataset.scrollLocked = "true";
    root.style.overflow = "hidden";

    if (window.scrollX !== scrollX || window.scrollY !== scrollY) {
      window.scrollTo(scrollX, scrollY);
    }

    const gutterAfter = window.innerWidth - root.clientWidth;
    const gutterDiff = gutterBefore - gutterAfter;
    if (gutterDiff > 0) {
      const computedPaddingRight =
        Number.parseFloat(getComputedStyle(root).paddingRight) || 0;
      root.style.paddingRight = `${computedPaddingRight + gutterDiff}px`;
    }

    const onTouchMove = (event: TouchEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(ALLOW_SCROLL_SELECTOR)) {
        return;
      }
      if (event.cancelable) {
        event.preventDefault();
      }
    };

    document.addEventListener("touchmove", onTouchMove, {
      passive: false,
      capture: true,
    });

    releaseLock = () => {
      document.removeEventListener("touchmove", onTouchMove, { capture: true });
      root.style.overflow = previousOverflow;
      root.style.paddingRight = previousPaddingRight;
      delete root.dataset.scrollLocked;
      if (window.scrollX !== scrollX || window.scrollY !== scrollY) {
        window.scrollTo(scrollX, scrollY);
      }
    };
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0 && releaseLock) {
      const unlock = releaseLock;
      releaseLock = null;
      unlock();
    }
  };
}
