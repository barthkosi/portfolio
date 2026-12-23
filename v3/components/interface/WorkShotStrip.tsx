"use client";

import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
} from "react";
import { buildTransformedImageUrl } from "@/lib/media";
import {
  addCylinderCard,
  clearCylinderCards,
  createCylinderView,
  disposeCylinderView,
  renderCylinder,
  resizeCylinderView,
  setCylinderPose,
  updateCylinderCard,
  type CylinderView,
} from "@/lib/work-cylinder";
import type { WorkShot } from "@/lib/work-projects";

const MAX_LEAN = 8;
const MAX_VELOCITY = 1.8;
const MAX_PITCH = 14;
const MAX_PITCH_VELOCITY = 10;
const MAX_SCROLL_VELOCITY = 2.4;

type WorkShotStripProps = {
  shots: WorkShot[];
  priority?: boolean;
};

type CachedSlot = {
  center: number;
  width: number;
  height: number;
  radiusPx: number;
  imageSrc?: string;
  video?: HTMLVideoElement;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function textureImageSrc(src: string) {
  return buildTransformedImageUrl(src, 1600, 85);
}

export function WorkShotStrip({ shots, priority = false }: WorkShotStripProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startScroll: number;
  } | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const strip = stripRef.current;
    const canvas = canvasRef.current;
    if (!stage || !strip || !canvas) return;

    const scroller =
      document.getElementById("app-scroll") ?? document.documentElement;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let frame = 0;
    let visible = false;
    let disposed = false;
    let stripWidth = 0;
    let stripHeight = 0;
    let stripTop = 0;
    let viewportHeight = 0;
    let slots: CachedSlot[] = [];
    let view: CylinderView | null = null;
    let activeCanvas = canvas;
    let mountChain = Promise.resolve();
    let mounting = false;
    let lastScroll = strip.scrollLeft;
    let lastScrollTop = scroller.scrollTop;
    let lastTime = 0;
    let velocity = 0;
    let scrollVelocity = 0;

    const setMode = (mode: "fallback" | "ready") => {
      stage.dataset.webgl = mode;
      if (mode === "fallback") stage.dataset.renderer = "";
    };

    const measure = () => {
      stripWidth = strip.clientWidth;
      stripHeight = strip.clientHeight;
      const scrollerRect = scroller.getBoundingClientRect();
      const stripRect = strip.getBoundingClientRect();
      stripTop = stripRect.top - scrollerRect.top + scroller.scrollTop;
      viewportHeight = scroller.clientHeight || window.innerHeight;
      const nodes = strip.querySelectorAll<HTMLElement>(".work-shot");
      slots = [];
      nodes.forEach((node, index) => {
        const shot = shots[index];
        if (!shot) return;
        const slot = node.parentElement;
        const video = node.querySelector("video") ?? undefined;
        slots.push({
          center: (slot?.offsetLeft ?? node.offsetLeft) + node.offsetWidth / 2,
          width: node.offsetWidth,
          height: node.offsetHeight,
          radiusPx: Number.parseFloat(getComputedStyle(node).borderRadius) || 22,
          imageSrc:
            shot.kind === "video" ? undefined : textureImageSrc(shot.src),
          video,
        });
      });
    };

    const mountView = () => {
      mountChain = mountChain.then(runMount, runMount);
      return mountChain;
    };

    const mountCards = async (forceWebGl2: boolean) => {
      if (!view) {
        const created = await createCylinderView(activeCanvas, forceWebGl2);
        view = created.view;
        activeCanvas = created.canvas;
        stage.dataset.renderer = view.backend;
      }
      if (view.cards.length > 0) clearCylinderCards(view);
      resizeCylinderView(view, stripWidth, stripHeight);
      await Promise.all(
        slots.map((slot) =>
          addCylinderCard(view!, {
            width: slot.width,
            height: slot.height,
            radiusPx: slot.radiusPx,
            imageSrc: slot.imageSrc,
            video: slot.video,
          }),
        ),
      );
    };

    const runMount = async () => {
      if (reduceMotion || disposed) return;
      mounting = true;
      try {
        await mountCards(false);
        if (disposed || !view) return;
        setMode("ready");
      } catch {
        const failedOnWebGpu = view?.backend === "webgpu";
        if (view) {
          disposeCylinderView(view);
          view = null;
        }
        if (failedOnWebGpu && !disposed) {
          const replacement = activeCanvas.cloneNode(false) as HTMLCanvasElement;
          replacement.className = activeCanvas.className;
          activeCanvas.replaceWith(replacement);
          activeCanvas = replacement;
          try {
            await mountCards(true);
            if (disposed || !view) return;
            setMode("ready");
            return;
          } catch {
            if (view) {
              disposeCylinderView(view);
              view = null;
            }
          }
        }
        setMode("fallback");
      } finally {
        mounting = false;
      }
    };

    const unmountView = () => {
      if (!view) return;
      disposeCylinderView(view);
      view = null;
      setMode("fallback");
    };

    const draw = (now: number) => {
      frame = 0;
      if (disposed) return;

      if (reduceMotion || !visible) {
        velocity = 0;
        scrollVelocity = 0;
        lastTime = 0;
        return;
      }

      const dt = lastTime === 0 ? 16.67 : clamp(now - lastTime, 1, 34);
      lastTime = now;

      const scrollLeft = strip.scrollLeft;
      const instant = (scrollLeft - lastScroll) / dt;
      lastScroll = scrollLeft;

      const scrollTop = scroller.scrollTop;
      const instantY = (scrollTop - lastScrollTop) / dt;
      lastScrollTop = scrollTop;

      const follow = 1 - Math.exp(-dt / 80);
      velocity += (instant - velocity) * follow;
      scrollVelocity += (instantY - scrollVelocity) * follow;
      if (Math.abs(velocity) < 0.004 && Math.abs(instant) < 0.004) velocity = 0;
      if (
        Math.abs(scrollVelocity) < 0.004 &&
        Math.abs(instantY) < 0.004
      ) {
        scrollVelocity = 0;
      }

      if (view && view.cards.length === slots.length) {
        const current = view;
        const radius = Math.max(stripWidth * 0.95, 640);
        const viewCenter = scrollLeft + stripWidth / 2;
        const lean = clamp(velocity / MAX_VELOCITY, -1, 1) * MAX_LEAN;
        current.cards.forEach((card, index) => {
          const slot = slots[index];
          if (!slot) return;
          updateCylinderCard(current, card, radius, slot.center - viewCenter);
        });

        const stripCenter = stripTop - scrollTop + stripHeight / 2;
        const vertical =
          (stripCenter - viewportHeight / 2) / Math.max(viewportHeight / 2, 1);
        const positionPitch = -clamp(vertical, -1, 1) * MAX_PITCH;
        const speedPitch =
          clamp(scrollVelocity / MAX_SCROLL_VELOCITY, -1, 1) *
          MAX_PITCH_VELOCITY;
        setCylinderPose(
          view,
          clamp(positionPitch + speedPitch, -24, 24),
          lean,
        );
        renderCylinder(view);
      }

      if (visible && !reduceMotion) {
        frame = window.requestAnimationFrame(draw);
      } else {
        lastTime = 0;
      }
    };

    const requestDraw = () => {
      if (frame || disposed) return;
      frame = window.requestAnimationFrame(draw);
    };

    const remeasure = () => {
      const previous = slots.map((slot) => `${slot.width}x${slot.height}`).join(",");
      const previousSize = `${stripWidth}x${stripHeight}`;
      measure();
      const next = slots.map((slot) => `${slot.width}x${slot.height}`).join(",");
      if (mounting) {
        requestDraw();
        return;
      }
      if (view && previous !== next) void mountView().then(requestDraw);
      else if (view && previousSize !== `${stripWidth}x${stripHeight}`) {
        resizeCylinderView(view, stripWidth, stripHeight);
      }
      requestDraw();
    };

    measure();
    setMode("fallback");

    strip.addEventListener("scroll", requestDraw, { passive: true });
    scroller.addEventListener("scroll", requestDraw, { passive: true });
    const resize = new ResizeObserver(remeasure);
    resize.observe(strip);
    resize.observe(scroller);

    const intersection = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) {
          void mountView().then(requestDraw);
        } else {
          unmountView();
        }
      },
      {
        root: scroller === document.documentElement ? null : scroller,
        rootMargin: "120px 0px",
        threshold: 0,
      },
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
          requestDraw();
        }
      },
      { root: null, threshold: 0.2 },
    );
    videos.forEach((video) => videoObserver.observe(video));

    return () => {
      disposed = true;
      strip.removeEventListener("scroll", requestDraw);
      scroller.removeEventListener("scroll", requestDraw);
      resize.disconnect();
      intersection.disconnect();
      videoObserver.disconnect();
      videos.forEach((video) => video.pause());
      if (frame) window.cancelAnimationFrame(frame);
      unmountView();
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
    <div ref={stageRef} className="work-cylinder-stage" data-webgl="fallback">
      <canvas ref={canvasRef} className="work-cylinder-canvas" aria-hidden="true" />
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
            return (
              <div className="work-shot-slot" key={`${shot.src}-${index}`}>
                <figure data-work-shot="" className="work-shot">
                  {isVideo ? (
                    <video
                      src={`/api/work-texture?src=${encodeURIComponent(shot.src)}`}
                      poster={shot.poster}
                      aria-label={shot.alt}
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      crossOrigin="anonymous"
                      draggable={false}
                    />
                  ) : (
                    <img
                      src={textureImageSrc(shot.src)}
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
    </div>
  );
}
