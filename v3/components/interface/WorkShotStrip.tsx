"use client";

import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
} from "react";
import { getOptimizedImageProps } from "@/lib/media";
import type { WorkShot } from "@/lib/work-projects";

const SHOT_WIDTHS = [640, 960, 1280, 1600] as const;
const SHOT_SIZES =
  "(min-width: 1100px) 520px, (min-width: 768px) 52vw, 78vw";
const MAX_THETA = 0.72;
const MAX_VELOCITY = 1.6;

type WorkShotStripProps = {
  shots: WorkShot[];
  priority?: boolean;
};

type CachedCard = {
  card: HTMLElement;
  center: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function WorkShotStrip({ shots, priority = false }: WorkShotStripProps) {
  const stripRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startScroll: number;
  } | null>(null);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let frame = 0;
    let visible = true;
    let stripWidth = 0;
    let radius = 280;
    let cards: CachedCard[] = [];
    let lastScroll = strip.scrollLeft;
    let lastTime = 0;
    let velocity = 0;

    const clearTransforms = () => {
      for (const item of cards) {
        item.card.style.transform = "";
      }
    };

    const measure = () => {
      stripWidth = strip.clientWidth;
      radius = Math.max(stripWidth * 0.92, 280);
      const slots = strip.querySelectorAll<HTMLElement>(".work-shot-slot");
      cards = [];
      slots.forEach((slot) => {
        const card = slot.querySelector<HTMLElement>("[data-work-shot]");
        if (!card) return;
        cards.push({
          card,
          center: slot.offsetLeft + slot.offsetWidth / 2,
        });
      });
    };

    const applyCylinder = (now: number) => {
      frame = 0;
      if (reduceMotion || !visible) {
        velocity = 0;
        lastTime = 0;
        clearTransforms();
        return;
      }

      const dt = lastTime === 0 ? 16.67 : clamp(now - lastTime, 1, 34);
      lastTime = now;

      const scrollLeft = strip.scrollLeft;
      const instant = (scrollLeft - lastScroll) / dt;
      lastScroll = scrollLeft;

      const follow = 1 - Math.exp(-dt / 80);
      velocity += (instant - velocity) * follow;
      if (Math.abs(velocity) < 0.004 && Math.abs(instant) < 0.004) {
        velocity = 0;
      }

      const bend = clamp(velocity / MAX_VELOCITY, -1, 1);
      const curve = 1 + Math.abs(bend) * 0.32;
      const viewCenter = scrollLeft + stripWidth * 0.42;
      const span = Math.max(stripWidth, 1);

      for (const item of cards) {
        const offset = item.center - viewCenter;
        const theta = clamp(
          offset / (radius / curve),
          -MAX_THETA * (1 + Math.abs(bend) * 0.18),
          MAX_THETA * (1 + Math.abs(bend) * 0.18),
        );
        const rotate = (theta * 180) / Math.PI + bend * clamp(offset / span, -0.85, 0.85) * 14;
        const shift = (radius / curve) * Math.sin(theta) - offset;
        const skew = bend * clamp(offset / span, -1, 1) * 4.5;
        item.card.style.transform = `translate3d(${shift.toFixed(2)}px, 0, 0) rotateY(${rotate.toFixed(3)}deg) skewX(${skew.toFixed(3)}deg)`;
      }

      if (velocity !== 0 || Math.abs(instant) > 0.004) {
        frame = window.requestAnimationFrame(applyCylinder);
      } else {
        lastTime = 0;
      }
    };

    const requestUpdate = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(applyCylinder);
    };

    const remeasure = () => {
      measure();
      requestUpdate();
    };

    measure();
    applyCylinder(performance.now());

    strip.addEventListener("scroll", requestUpdate, { passive: true });
    const resize = new ResizeObserver(remeasure);
    resize.observe(strip);
    const track = strip.querySelector(".work-strip__track");
    if (track) resize.observe(track);

    const intersection = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        requestUpdate();
      },
      { root: null, threshold: 0 },
    );
    intersection.observe(strip);

    const videos = Array.from(strip.querySelectorAll("video"));
    const videoObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement;
          if (reduceMotion || !entry.isIntersecting) {
            video.pause();
            continue;
          }
          void video.play().catch(() => {});
        }
      },
      { root: null, threshold: 0.2 },
    );
    videos.forEach((video) => videoObserver.observe(video));

    return () => {
      strip.removeEventListener("scroll", requestUpdate);
      resize.disconnect();
      intersection.disconnect();
      videoObserver.disconnect();
      videos.forEach((video) => video.pause());
      if (frame) window.cancelAnimationFrame(frame);
      clearTransforms();
    };
  }, [shots]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const strip = stripRef.current;
    if (!strip) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: strip.scrollLeft,
    };
    strip.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const strip = stripRef.current;
    if (!drag || !strip || drag.pointerId !== event.pointerId) return;
    strip.scrollLeft = drag.startScroll - (event.clientX - drag.startX);
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const strip = stripRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (strip?.hasPointerCapture(event.pointerId)) {
      strip.releasePointerCapture(event.pointerId);
    }
  };

  if (shots.length === 0) return null;

  return (
    <div
      ref={stripRef}
      className="work-strip"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className="work-strip__track">
        {shots.map((shot, index) => {
          const isVideo = shot.kind === "video";
          const imgProps = isVideo
            ? null
            : getOptimizedImageProps({
                src: shot.src,
                widths: SHOT_WIDTHS,
                sizes: SHOT_SIZES,
                maxWidth: shot.width,
                quality: 85,
              });

          return (
            <div className="work-shot-slot" key={`${shot.src}-${index}`}>
              <figure data-work-shot="" className="work-shot">
                {isVideo ? (
                  <video
                    src={shot.src}
                    poster={shot.poster}
                    aria-label={shot.alt}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    draggable={false}
                  />
                ) : (
                  <img
                    {...imgProps}
                    alt={shot.alt}
                    width={shot.width}
                    height={shot.height}
                    loading={priority && index < 2 ? "eager" : "lazy"}
                    decoding="async"
                    draggable={false}
                  />
                )}
              </figure>
            </div>
          );
        })}
      </div>
    </div>
  );
}
