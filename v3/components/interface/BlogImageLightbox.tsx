"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";

/** Keep in sync with view-transition-name in styles/animations.css. */
export const BLOG_IMAGE_TRANSITION_NAME = "blog-image";

const FALLBACK_MAX_WIDTH = 1600;
const FALLBACK_GUTTER = 32;

export type LightboxImage = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
};

type BlogImageLightboxProps = {
  image: LightboxImage;
  onClose: () => void;
};

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> };
};

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readPxVar(name: string, fallback: number): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name);
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export function measureLightboxFrame(
  viewport: { width: number; height: number },
  naturalWidth?: number,
  naturalHeight?: number,
): { width: number; height: number } {
  const maxWidthCap = readPxVar("--lightbox-image-max-width", FALLBACK_MAX_WIDTH);
  const gutter = readPxVar("--lightbox-viewport-gutter", FALLBACK_GUTTER);
  const maxWidth = Math.max(1, Math.min(maxWidthCap, viewport.width - gutter * 2));
  const maxHeight = Math.max(1, viewport.height - gutter * 2);

  if (!naturalWidth || !naturalHeight || naturalWidth <= 0 || naturalHeight <= 0) {
    return { width: Math.round(maxWidth), height: Math.round(maxHeight) };
  }

  const scale = Math.min(maxWidth / naturalWidth, maxHeight / naturalHeight);
  return {
    width: Math.max(1, Math.round(naturalWidth * scale)),
    height: Math.max(1, Math.round(naturalHeight * scale)),
  };
}

/**
 * Runs a same-document view transition around a DOM update.
 * Browsers without the API, and users who prefer reduced motion, still apply
 * the update immediately.
 */
export function runViewTransition(update: () => void): Promise<void> | null {
  const start = (document as ViewTransitionDocument).startViewTransition;
  let ran = false;
  const apply = () => {
    if (ran) return;
    ran = true;
    flushSync(update);
  };

  if (!start || prefersReducedMotion()) {
    apply();
    return null;
  }

  try {
    const transition = start.call(document, apply);
    return transition.finished.then(
      () => undefined,
      () => undefined,
    );
  } catch {
    apply();
    return null;
  }
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4.22 4.22a.75.75 0 0 1 1.06 0L8 6.94l2.72-2.72a.75.75 0 1 1 1.06 1.06L9.06 8l2.72 2.72a.75.75 0 1 1-1.06 1.06L8 9.06l-2.72 2.72a.75.75 0 0 1-1.06-1.06L6.94 8 4.22 5.28a.75.75 0 0 1 0-1.06Z"
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function BlogImageLightbox({ image, onClose }: BlogImageLightboxProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const [viewport, setViewport] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));

  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useLayoutEffect(() => {
    const scroller = document.getElementById("app-scroll");
    if (scroller) {
      scroller.dataset.scrollLocked = "true";
      scroller.setAttribute("inert", "");
    }

    closeButtonRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key === "Tab") {
        event.preventDefault();
        closeButtonRef.current?.focus({ preventScroll: true });
      }
    };

    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };

    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      if (scroller) {
        delete scroller.dataset.scrollLocked;
        scroller.removeAttribute("inert");
      }
    };
  }, []);

  const frame = measureLightboxFrame(viewport, image.width, image.height);
  const dialogLabel = image.alt || "Expanded image";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dialogLabel}
      className="fixed inset-0 z-[110] flex items-center justify-center"
      onClick={() => onClose()}
    >
      <div
        className="blog-lightbox-backdrop absolute inset-0 bg-overlay-100/80"
        aria-hidden="true"
      />
      <button
        ref={closeButtonRef}
        type="button"
        aria-label="Close image"
        className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-[2] flex size-11 cursor-pointer items-center justify-center rounded-full bg-background-inverse text-content-inverse transition-opacity outline-none hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-background-inverse"
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
      >
        <CloseIcon />
      </button>
      <img
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        draggable={false}
        decoding="sync"
        className="blog-lightbox-image relative z-[1] min-w-0 flex-none rounded-[16px] object-contain select-none"
        style={{ width: frame.width, height: frame.height }}
        onClick={(event) => event.stopPropagation()}
      />
    </div>,
    document.body,
  );
}
