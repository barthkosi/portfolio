"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  BLOG_IMAGE_TRANSITION_NAME,
  BlogImageLightbox,
  runViewTransition,
  viewTransitionWillRun,
  type LightboxImage,
} from "@/components/interface/BlogImageLightbox";
import { getOptimizedImageProps } from "@/lib/media";

export type BlogMediaItem = {
  src: string;
  alt?: string;
  caption?: string;
  kind?: "image" | "video";
  width?: number;
  height?: number;
};

type BlogMediaBlockProps = {
  items: BlogMediaItem[];
  hasMediaBefore?: boolean;
  hasMediaAfter?: boolean;
  isShowcase?: boolean;
  priority?: boolean;
  className?: string;
};

const VIDEO_EXT_RE = /\.(mp4|webm|mov)(\?.*)?$/i;
const SINGLE_MEDIA_WIDTHS = [640, 1080, 1600] as const;
const MULTI_STANDARD_WIDTHS = [480, 800] as const;
const MULTI_SHOWCASE_WIDTHS = [480, 800, 1080] as const;

type TransitionClaim = {
  release: () => void;
};

let transitionClaim: TransitionClaim | null = null;

function claimThumbnail(claim: TransitionClaim) {
  if (transitionClaim && transitionClaim !== claim) {
    transitionClaim.release();
  }
  transitionClaim = claim;
}

function isVideoItem(item: BlogMediaItem): boolean {
  return item.kind === "video" || VIDEO_EXT_RE.test(item.src);
}

function getMediaImageSizes(count: number, isShowcase: boolean): string {
  if (count <= 1) {
    return isShowcase
      ? "(min-width: 1664px) 1600px, (min-width: 768px) calc(100vw - 64px), calc(100vw - 32px)"
      : "(min-width: 1024px) 704px, (min-width: 768px) 640px, calc(100vw - 32px)";
  }
  // Columns stay in a row at every breakpoint, so each image only occupies
  // its share of the content width (page padding plus the 8px mobile/tablet gap).
  const mobileGaps = 8 * (count - 1);
  return isShowcase
    ? `(min-width: 1664px) ${Math.round(1600 / count)}px, (min-width: 768px) calc((100vw - 64px) / ${count}), calc((100vw - 32px - ${mobileGaps}px) / ${count})`
    : `(min-width: 768px) ${Math.round(704 / count)}px, calc((100vw - 32px - ${mobileGaps}px) / ${count})`;
}

function imageLabel(item: BlogMediaItem): string {
  return item.alt ?? item.caption ?? "";
}

export function BlogMediaBlock({
  items,
  hasMediaBefore = false,
  hasMediaAfter = false,
  isShowcase = false,
  priority = false,
  className,
}: BlogMediaBlockProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [activeImage, setActiveImage] = useState<LightboxImage | null>(null);
  const [namedIndex, setNamedIndex] = useState<number | null>(null);
  const [closeVisible, setCloseVisible] = useState(false);
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const activeIndexRef = useRef<number | null>(null);
  const nameTokenRef = useRef(0);
  const mountedRef = useRef(true);
  const claimRef = useRef<TransitionClaim>({
    release: () => {
      if (mountedRef.current) setNamedIndex(null);
    },
  });

  useEffect(() => {
    mountedRef.current = true;
    const claim = claimRef.current;
    return () => {
      mountedRef.current = false;
      nameTokenRef.current += 1;
      if (transitionClaim === claim) transitionClaim = null;
    };
  }, []);

  const closeImage = () => {
    const index = activeIndexRef.current;
    if (index == null) return;

    const token = nameTokenRef.current;
    activeIndexRef.current = null;
    // Drop the control before the close morph is captured, so it cannot ride
    // along in the root snapshot and dim under the scrim.
    flushSync(() => setCloseVisible(false));
    const finished = runViewTransition(() => {
      claimThumbnail(claimRef.current);
      setActiveIndex(null);
      setActiveImage(null);
      setNamedIndex(index);
    });

    const finishClose = () => {
      if (!mountedRef.current || nameTokenRef.current !== token) return;
      if (activeIndexRef.current == null) {
        setNamedIndex((current) => (current === index ? null : current));
        if (transitionClaim === claimRef.current) transitionClaim = null;
        returnFocusRef.current?.focus({ preventScroll: true });
      }
    };

    if (finished) finished.then(finishClose);
    else finishClose();
  };

  const openImage = (index: number, trigger: HTMLButtonElement) => {
    const item = items[index];
    if (!item || isVideoItem(item) || activeIndexRef.current != null) return;

    nameTokenRef.current += 1;
    activeIndexRef.current = index;
    returnFocusRef.current = trigger;
    // Reuse the bitmap already on screen so the transition does not swap in a
    // larger candidate that decodes halfway through the morph.
    const displayed = trigger.querySelector("img")?.currentSrc || item.src;
    const next: LightboxImage = {
      src: displayed,
      alt: imageLabel(item),
      width: item.width,
      height: item.height,
    };

    // The thumbnail needs the shared name before the transition captures the
    // old state. The expanded image takes the name in the update below.
    flushSync(() => {
      claimThumbnail(claimRef.current);
      setNamedIndex(index);
    });
    const animate = viewTransitionWillRun();
    const openToken = nameTokenRef.current;
    const finished = runViewTransition(() => {
      setNamedIndex(null);
      setActiveIndex(index);
      setActiveImage(next);
      // Stay hidden through the morph. Reduced motion reveals it immediately.
      setCloseVisible(!animate);
    });
    if (finished) {
      finished.then(() => {
        if (!mountedRef.current || nameTokenRef.current !== openToken) return;
        if (activeIndexRef.current === index) setCloseVisible(true);
      });
    }
  };

  if (items.length === 0) return null;

  const topPadding = hasMediaBefore ? "pt-0" : "pt-6";
  const bottomPadding = hasMediaAfter ? "pb-2 lg:pb-4" : "pb-4";
  const desktopBleed = isShowcase ? "" : "lg:-mx-8 lg:w-[calc(100%+64px)]";
  const widths =
    items.length <= 1
      ? SINGLE_MEDIA_WIDTHS
      : isShowcase
        ? MULTI_SHOWCASE_WIDTHS
        : MULTI_STANDARD_WIDTHS;
  const sizes = getMediaImageSizes(items.length, isShowcase);

  return (
    <div
      className={
        className ??
        `relative flex w-full min-w-0 shrink-0 flex-row flex-nowrap items-start justify-center gap-2 lg:gap-4 ${topPadding} ${bottomPadding} ${desktopBleed}`
      }
    >
      {items.map((item, index) => {
        const hasDimensions =
          typeof item.width === "number" &&
          item.width > 0 &&
          typeof item.height === "number" &&
          item.height > 0;
        const aspectStyle = hasDimensions
          ? { aspectRatio: `${item.width} / ${item.height}` }
          : undefined;
        const isVideo = isVideoItem(item);
        const imgProps = isVideo
          ? null
          : getOptimizedImageProps({
              src: item.src,
              widths,
              sizes,
              maxWidth: hasDimensions ? item.width : null,
            });
        const label = imageLabel(item);
        const isExpanded = activeIndex === index;

        return (
          <figure
            key={`${item.src}-${index}`}
            className="relative flex min-w-0 flex-[1_0_0] flex-col items-start justify-start gap-2"
          >
            {isVideo ? (
              <div
                style={aspectStyle}
                className="relative w-full shrink-0 overflow-clip rounded-[16px]"
              >
                <video
                  src={item.src}
                  aria-label={label}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className={
                    hasDimensions
                      ? "pointer-events-none block size-full rounded-[16px] object-cover"
                      : "pointer-events-none block h-auto w-full rounded-[16px]"
                  }
                />
              </div>
            ) : (
              imgProps && (
                <button
                  ref={(node) => {
                    triggerRefs.current[index] = node;
                  }}
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={isExpanded}
                  aria-label={label ? `Expand image: ${label}` : "Expand image"}
                  onClick={(event) => openImage(index, event.currentTarget)}
                  style={{
                    ...aspectStyle,
                    viewTransitionName:
                      namedIndex === index ? BLOG_IMAGE_TRANSITION_NAME : "none",
                  }}
                  className={`relative block w-full min-w-0 shrink-0 cursor-pointer overflow-clip rounded-[16px] border-0 bg-transparent p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content-tertiary ${
                    isExpanded ? "invisible" : ""
                  }`}
                >
                  <img
                    {...imgProps}
                    alt={label}
                    width={hasDimensions ? item.width : undefined}
                    height={hasDimensions ? item.height : undefined}
                    loading={priority ? "eager" : "lazy"}
                    fetchPriority={priority ? "high" : undefined}
                    decoding="async"
                    draggable={false}
                    className={
                      hasDimensions
                        ? "pointer-events-none block size-full rounded-[16px] object-cover"
                        : "pointer-events-none block h-auto w-full rounded-[16px]"
                    }
                  />
                </button>
              )
            )}
            {item.caption && (
              <figcaption className="relative flex w-full max-w-[720px] shrink-0 flex-col items-center justify-start gap-5">
                <p className="label-xs w-full shrink-0 text-center text-content-tertiary">
                  {item.caption}
                </p>
              </figcaption>
            )}
          </figure>
        );
      })}
      {activeImage && (
        <BlogImageLightbox image={activeImage} closeVisible={closeVisible} onClose={closeImage} />
      )}
    </div>
  );
}
