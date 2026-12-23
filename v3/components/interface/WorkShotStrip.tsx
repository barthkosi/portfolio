"use client";

import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
} from "react";
import { TransitionLink } from "@/components/interface/PageTransition";
import { getOptimizedImageProps } from "@/lib/media";
import type { WorkShot } from "@/lib/work-projects";

const SHOT_WIDTHS = [480, 800, 1200] as const;
const SHOT_SIZES = "(min-width: 1200px) 520px, (min-width: 768px) 420px, 78vw";
const MAX_THETA = 0.94 * Math.acos(0.5965909090909091);
const SIN_MAX_THETA = Math.sin(MAX_THETA);
const COS_MAX_THETA = Math.cos(MAX_THETA);
const CANVAS_PAD_X = 56;
const CANVAS_PAD_Y = 28;
const COLUMN_STEP = 2;

type WorkShotStripProps = {
  shots: WorkShot[];
  href?: string;
  external?: boolean;
  priority?: boolean;
};

type CylinderPose = {
  cx: number;
  cz: number;
};

function wrapShot(
  href: string | undefined,
  external: boolean | undefined,
  children: ReactNode,
) {
  if (!href) return children;
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return <TransitionLink href={href}>{children}</TransitionLink>;
}

function cylinderPose(s: number, radius: number): CylinderPose {
  const theta = s / radius;
  const absTheta = Math.abs(theta);
  const sign = theta < 0 ? -1 : 1;

  if (absTheta <= MAX_THETA) {
    return {
      cx: radius * Math.sin(theta),
      cz: radius * (Math.cos(theta) - 1),
    };
  }

  const over = absTheta - MAX_THETA;
  return {
    cx: sign * (radius * SIN_MAX_THETA + over * radius * COS_MAX_THETA),
    cz: radius * (COS_MAX_THETA - 1) - over * radius * SIN_MAX_THETA,
  };
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  width: number,
  height: number,
  sourceWidth: number,
  sourceHeight: number,
) {
  const imageRatio = sourceWidth / sourceHeight;
  const frameRatio = width / height;
  let sx = 0;
  let sy = 0;
  let sw = sourceWidth;
  let sh = sourceHeight;

  if (imageRatio > frameRatio) {
    sw = sourceHeight * frameRatio;
    sx = (sourceWidth - sw) / 2;
  } else {
    sh = sourceWidth / frameRatio;
    sy = (sourceHeight - sh) / 2;
  }

  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, width, height);
}

function sourceSize(image: HTMLImageElement, bitmap: ImageBitmap | null) {
  if (bitmap) return { width: bitmap.width, height: bitmap.height };
  return { width: image.naturalWidth, height: image.naturalHeight };
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function paintFlatCard(
  image: HTMLImageElement,
  bitmap: ImageBitmap | null,
  width: number,
  height: number,
  radius: number,
  dpr: number,
) {
  const flat = document.createElement("canvas");
  flat.width = Math.max(1, Math.round(width * dpr));
  flat.height = Math.max(1, Math.round(height * dpr));
  const ctx = flat.getContext("2d");
  if (!ctx) return null;

  const source = bitmap ?? image;
  const size = sourceSize(image, bitmap);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  roundRectPath(ctx, 0.5, 0.5, width - 1, height - 1, radius);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  if (size.width > 0 && size.height > 0) {
    drawCover(ctx, source, width, height, size.width, size.height);
  }
  ctx.restore();
  ctx.strokeStyle = "rgb(17 17 17 / 0.08)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, 0.5, 0.5, width - 1, height - 1, radius);
  ctx.stroke();
  return flat;
}

function drawCurvedCard({
  canvas,
  flat,
  cardWidth,
  cardHeight,
  cardContentLeft,
  viewCenter,
  radius,
  distance,
  zoom,
  dpr,
}: {
  canvas: HTMLCanvasElement;
  flat: HTMLCanvasElement;
  cardWidth: number;
  cardHeight: number;
  cardContentLeft: number;
  viewCenter: number;
  radius: number;
  distance: number;
  zoom: number;
  dpr: number;
}) {
  const cssWidth = cardWidth + CANVAS_PAD_X * 2;
  const cssHeight = cardHeight + CANVAS_PAD_Y * 2;
  const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
  const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  const axisX = viewCenter;
  const projectX = (contentX: number) => {
    const pose = cylinderPose(contentX - viewCenter, radius);
    const persp = (zoom * distance) / Math.max(distance - pose.cz, 1);
    return axisX + pose.cx * persp;
  };
  const projectScale = (contentX: number) => {
    const pose = cylinderPose(contentX - viewCenter, radius);
    return (zoom * distance) / Math.max(distance - pose.cz, 1);
  };

  const flatLeft = cardContentLeft;
  for (let x = 0; x < cardWidth; x += COLUMN_STEP) {
    const slice = Math.min(COLUMN_STEP, cardWidth - x);
    const contentX = cardContentLeft + x;
    const nextX = contentX + slice;
    const destLeft = projectX(contentX) - flatLeft + CANVAS_PAD_X;
    const destRight = projectX(nextX) - flatLeft + CANVAS_PAD_X;
    const destWidth = Math.max(0.6, destRight - destLeft + 0.35);
    const scale = projectScale(contentX + slice / 2);
    const destHeight = cardHeight * scale;
    const destTop = CANVAS_PAD_Y + (cardHeight - destHeight) / 2;
    const sourceX = (x / cardWidth) * flat.width;
    const sourceW = Math.max(1, (slice / cardWidth) * flat.width);

    ctx.drawImage(
      flat,
      sourceX,
      0,
      sourceW,
      flat.height,
      destLeft,
      destTop,
      destWidth,
      destHeight,
    );
  }
}

export function WorkShotStrip({
  shots,
  href,
  external,
  priority = false,
}: WorkShotStripProps) {
  const stripRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startScroll: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let frame = 0;
    const flatCache = new WeakMap<HTMLElement, HTMLCanvasElement>();
    const bitmapCache = new WeakMap<HTMLElement, ImageBitmap>();
    const bitmapPending = new WeakSet<HTMLElement>();
    const bitmaps: ImageBitmap[] = [];

    const applyCylinder = () => {
      frame = 0;
      const slots = strip.querySelectorAll<HTMLElement>(".work-shot-slot");
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const radius = Math.max(strip.clientWidth * 0.92, 280);
      const distance = radius * 1.28;
      const zoom = 1;
      const viewCenter = strip.scrollLeft + strip.clientWidth * 0.42;
      const viewLeft = strip.scrollLeft - 80;
      const viewRight = strip.scrollLeft + strip.clientWidth + 80;

      slots.forEach((slot) => {
        const card = slot.querySelector<HTMLElement>("[data-work-shot]");
        const image = card?.querySelector("img");
        const canvas = card?.querySelector("canvas");
        if (!card || !image || !canvas) return;

        if (reduceMotion) {
          card.classList.remove("is-curved");
          return;
        }

        const cardLeft = slot.offsetLeft;
        const cardRight = cardLeft + slot.offsetWidth;
        if (cardRight < viewLeft || cardLeft > viewRight) return;
        if (!image.complete || image.naturalWidth === 0) return;

        const bitmap = bitmapCache.get(card) ?? null;
        if (!bitmap) {
          if (!bitmapPending.has(card)) {
            bitmapPending.add(card);
            createImageBitmap(image)
              .then((nextBitmap) => {
                bitmapCache.set(card, nextBitmap);
                bitmaps.push(nextBitmap);
                requestUpdate();
              })
              .catch(() => {
                bitmapPending.delete(card);
              });
          }
          return;
        }

        const cardWidth = card.clientWidth;
        const cardHeight = card.clientHeight;
        if (cardWidth < 2 || cardHeight < 2) return;

        const radiusPx = Number.parseFloat(
          getComputedStyle(card).borderRadius,
        ) || 22;
        let flat = flatCache.get(card);
        if (
          !flat ||
          flat.width !== Math.round(cardWidth * dpr) ||
          flat.height !== Math.round(cardHeight * dpr)
        ) {
          flat =
            paintFlatCard(
              image,
              bitmap,
              cardWidth,
              cardHeight,
              radiusPx,
              dpr,
            ) ?? undefined;
          if (!flat) return;
          flatCache.set(card, flat);
        }

        drawCurvedCard({
          canvas,
          flat,
          cardWidth,
          cardHeight,
          cardContentLeft: cardLeft,
          viewCenter,
          radius,
          distance,
          zoom,
          dpr,
        });
        card.classList.add("is-curved");
      });
    };

    const requestUpdate = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(applyCylinder);
    };

    const images = strip.querySelectorAll("img");
    images.forEach((image) => {
      image.addEventListener("load", requestUpdate);
    });

    applyCylinder();
    strip.addEventListener("scroll", requestUpdate, { passive: true });
    const resize = new ResizeObserver(requestUpdate);
    resize.observe(strip);

    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      if (strip.scrollWidth <= strip.clientWidth + 1) return;
      const maxScroll = strip.scrollWidth - strip.clientWidth;
      const next = strip.scrollLeft + event.deltaY;
      if (
        (event.deltaY < 0 && strip.scrollLeft <= 0) ||
        (event.deltaY > 0 && strip.scrollLeft >= maxScroll - 1)
      ) {
        return;
      }
      event.preventDefault();
      strip.scrollLeft = Math.max(0, Math.min(maxScroll, next));
    };
    strip.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      images.forEach((image) => {
        image.removeEventListener("load", requestUpdate);
      });
      strip.removeEventListener("scroll", requestUpdate);
      strip.removeEventListener("wheel", onWheel);
      resize.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      bitmaps.forEach((bitmap) => bitmap.close());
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
      moved: false,
    };
    strip.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const strip = stripRef.current;
    if (!drag || !strip || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    if (Math.abs(dx) > 3) drag.moved = true;
    strip.scrollLeft = drag.startScroll - dx;
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const strip = stripRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    suppressClickRef.current = drag.moved;
    dragRef.current = null;
    if (strip?.hasPointerCapture(event.pointerId)) {
      strip.releasePointerCapture(event.pointerId);
    }
  };

  const onClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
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
      onClickCapture={onClickCapture}
    >
      <div className="work-strip__track">
        {shots.map((shot, index) => {
          const imgProps = getOptimizedImageProps({
            src: shot.src,
            widths: SHOT_WIDTHS,
            sizes: SHOT_SIZES,
            maxWidth: shot.width,
          });
          const card = (
            <figure
              data-work-shot=""
              className="work-shot"
              style={
                shot.width && shot.height
                  ? { aspectRatio: `${shot.width} / ${shot.height}` }
                  : undefined
              }
            >
              <img
                {...imgProps}
                alt={shot.alt}
                loading={priority && index < 2 ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
              />
              <canvas className="work-shot__curve" aria-hidden="true" />
            </figure>
          );

          return (
            <div className="work-shot-slot" key={`${shot.src}-${index}`}>
              {wrapShot(href, external, card)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
