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
const MAX_ROTATE = 32;
const MAX_LEAN = 12;
const MAX_VELOCITY = 1.8;
const EDGE_SCALE = 0.9;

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

      const lean = clamp(velocity / MAX_VELOCITY, -1, 1) * MAX_LEAN;
      const viewCenter = scrollLeft + stripWidth / 2;
      const half = Math.max(stripWidth / 2, 1);

      for (const item of cards) {
        const offset = item.center - viewCenter;
        const t = clamp(offset / half, -1, 1);
        const curve = t * MAX_ROTATE;
        const bend = lean * (0.35 + 0.65 * Math.abs(t));
        const rotate = clamp(curve + bend, -46, 46);
        const scale = 1 - (1 - EDGE_SCALE) * Math.abs(t);
        item.card.style.zIndex = String(Math.round((1 - Math.abs(t)) * 20));
        item.card.style.transform = `perspective(1000px) rotateY(${rotate.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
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
