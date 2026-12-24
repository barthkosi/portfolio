"use client";

import { useEffect, useRef } from "react";
import {
  cylinderConstants,
  layoutStrip,
  WORK_FALLBACK_ASPECT,
  WORK_MAX_THETA,
  WorkGalleryRenderer,
  type GalleryCardDraw,
} from "@/lib/work-gallery";
import type { WorkProject, WorkShot } from "@/lib/work-projects";

const WIDE_QUERY =
  "(min-width: 1024px) and (orientation: landscape), (min-width: 1200px)";
const ROLL_MS = 1500;
const ROLL_DELAY = 40;
const ROLL_STAGGER = 150;
const MAX_CONCURRENT_LOADS = 4;

type RowRuntime = {
  id: string;
  shots: WorkShot[];
  offset: number;
  velocity: number;
  aspects: number[];
  widths: number[];
  starts: number[];
  loopLen: number;
  cardH: number;
  firstLeft: number;
  rowTop: number;
  rowLeft: number;
  videos: Array<HTMLVideoElement | null>;
};

type DragState = {
  rowId: string;
  pointerId: number;
  startX: number;
  startY: number;
  startOffset: number;
  lastX: number;
  lastTime: number;
  velocity: number;
  dragging: boolean;
  touch: boolean;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function textureKey(shot: WorkShot) {
  return shot.src;
}

function bezierRoll(t: number) {
  const x = clamp(t, 0, 1);
  // cubic-bezier(0.22, 0.9, 0.3, 1)
  const cx = 3 * 0.22;
  const bx = 3 * (0.3 - 0.22) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * 0.9;
  const by = 3 * (1 - 0.9) - cy;
  const ay = 1 - cy - by;
  let guess = x;
  for (let i = 0; i < 5; i++) {
    const current =
      ((ax * guess + bx) * guess + cx) * guess - x;
    const slope = (3 * ax * guess + 2 * bx) * guess + cx;
    if (Math.abs(slope) < 1e-6) break;
    guess = clamp(guess - current / slope, 0, 1);
  }
  return ((ay * guess + by) * guess + cy) * guess;
}

function cardStart(row: RowRuntime, index: number) {
  if (row.loopLen <= 0 || row.starts.length === 0) return 0;
  const wrapped = ((index % row.starts.length) + row.starts.length) % row.starts.length;
  const loop = Math.floor(index / row.starts.length);
  return loop * row.loopLen + row.starts[wrapped];
}

function nearestCardIndex(row: RowRuntime, offset: number) {
  let best = 0;
  let bestDist = Infinity;
  const guess = Math.max(0, Math.round(offset / Math.max(row.loopLen, 1)));
  for (let loop = Math.max(0, guess - 1); loop <= guess + 2; loop++) {
    for (let i = 0; i < row.starts.length; i++) {
      const index = loop * row.starts.length + i;
      const start = cardStart(row, index);
      const dist = Math.abs(start - offset);
      if (dist < bestDist) {
        bestDist = dist;
        best = index;
      }
    }
  }
  return best;
}

export function WorkGallery({ projects }: { projects: WorkProject[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvasNode = canvasRef.current;
    const stage = stageRef.current;
    if (!canvasNode || !stage) return;

    const scroller =
      document.getElementById("app-scroll") ?? document.documentElement;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const wideMedia = window.matchMedia(WIDE_QUERY);

    let disposed = false;
    let canvas = canvasNode;
    let renderer: WorkGalleryRenderer | null = null;
    let frame = 0;
    let viewW = 1;
    let viewH = 1;
    let overscan = 0;
    let canvasH = 1;
    let stageTop = 0;
    let scrollTop = 0;
    let wide = wideMedia.matches;
    let rollStart = performance.now();
    const rows = new Map<string, RowRuntime>();
    const rowList: RowRuntime[] = [];
    const cards: GalleryCardDraw[] = [];
    const loading = new Set<string>();
    const queued = new Set<string>();
    const loadQueue: Array<{ row: RowRuntime; index: number; key: string }> = [];
    let activeLoads = 0;
    let drag: DragState | null = null;
    let springFrame = 0;

    const readScrollTop = () =>
      scroller === document.documentElement
        ? window.scrollY || document.documentElement.scrollTop
        : scroller.scrollTop;

    const ensureRows = () => {
      for (const project of projects) {
        if (rows.has(project.id)) continue;
        const row: RowRuntime = {
          id: project.id,
          shots: project.shots,
          offset: 0,
          velocity: 0,
          aspects: project.shots.map((shot) =>
            shot.width && shot.height
              ? shot.width / shot.height
              : WORK_FALLBACK_ASPECT,
          ),
          widths: [],
          starts: [],
          loopLen: 1,
          cardH: 0,
          firstLeft: 0,
          rowTop: 0,
          rowLeft: 0,
          videos: project.shots.map(() => null),
        };
        rows.set(project.id, row);
        rowList.push(row);
      }
    };

    const measure = () => {
      if (!renderer) return;
      wide = wideMedia.matches;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scrollerRect =
        scroller === document.documentElement
          ? { top: 0 }
          : scroller.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      viewW = stage.clientWidth || stageRect.width || window.innerWidth || 1;
      viewH =
        scroller === document.documentElement
          ? window.innerHeight
          : scroller.clientHeight || window.innerHeight;
      scrollTop = readScrollTop();
      stageTop = stageRect.top - scrollerRect.top + scrollTop;
      const maxCanvasH = Math.max(viewH, Math.floor(4096 / dpr));
      overscan = Math.max(
        0,
        Math.min(
          220,
          Math.round(viewH * 0.25),
          Math.floor((maxCanvasH - viewH) / 2),
        ),
      );
      canvasH = viewH + 2 * overscan;
      canvas.style.height = `${canvasH}px`;
      canvas.style.transform = `translate3d(0, ${scrollTop - stageTop - overscan}px, 0)`;
      renderer.resize(viewW, viewH, canvasH);

      for (const project of projects) {
        const row = rows.get(project.id);
        const section = document.getElementById(`work-${project.slug}`);
        const hit = section?.querySelector<HTMLElement>("[data-work-hit]");
        const probe = section?.querySelector<HTMLElement>("[data-work-probe]");
        if (!row || !section || !hit || !probe) continue;
        const hitRect = hit.getBoundingClientRect();
        row.cardH = probe.offsetHeight || hit.clientHeight;
        row.firstLeft = probe.offsetLeft;
        row.rowTop = hitRect.top - stageRect.top;
        row.rowLeft = hitRect.left - stageRect.left;
        const layout = layoutStrip(row.aspects, row.cardH);
        row.widths = layout.widths;
        row.starts = layout.starts;
        row.loopLen = layout.loopLen;
        row.shots.forEach((shot, index) => {
          if (shot.kind !== "video") return;
          const video = section.querySelector<HTMLVideoElement>(
            `video[data-shot-index="${index}"]`,
          );
          row.videos[index] = video;
        });
      }
    };

    const requestDraw = () => {
      if (frame || disposed) return;
      frame = window.requestAnimationFrame(draw);
    };

    const rollAmount = (row: RowRuntime, now: number, viewportTop: number) => {
      if (reduceMotion) return 0;
      const stagger =
        ROLL_STAGGER *
        clamp((row.rowTop - viewportTop) / Math.max(viewH, 1), 0, 1);
      const t = (now - rollStart - ROLL_DELAY - stagger) / ROLL_MS;
      return 1 - bezierRoll(t);
    };

    const pumpLoads = () => {
      const active = renderer;
      if (!active || disposed) return;
      while (activeLoads < MAX_CONCURRENT_LOADS && loadQueue.length > 0) {
        const job = loadQueue.shift()!;
        queued.delete(job.key);
        if (active.hasTexture(job.key) || loading.has(job.key)) continue;
        loading.add(job.key);
        activeLoads++;
        void active
          .loadImage(job.key, job.key)
          .then((size) => {
            if (disposed || !size || size.width <= 0 || size.height <= 0) return;
            const aspect = size.width / size.height;
            if (Math.abs(aspect - job.row.aspects[job.index]) > 0.01) {
              job.row.aspects[job.index] = aspect;
              const layout = layoutStrip(job.row.aspects, job.row.cardH);
              job.row.widths = layout.widths;
              job.row.starts = layout.starts;
              job.row.loopLen = layout.loopLen;
            }
          })
          .catch(() => {})
          .finally(() => {
            loading.delete(job.key);
            activeLoads--;
            requestDraw();
            pumpLoads();
          });
      }
    };

    const enqueueImage = (row: RowRuntime, index: number, key: string) => {
      if (!renderer || renderer.hasTexture(key) || loading.has(key) || queued.has(key)) {
        return;
      }
      queued.add(key);
      loadQueue.push({ row, index, key });
      pumpLoads();
    };

    const syncVideo = (row: RowRuntime, index: number, key: string) => {
      const active = renderer;
      const video = row.videos[index];
      if (!active || !video) return;
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        const aspect = video.videoWidth / video.videoHeight;
        if (Math.abs(aspect - row.aspects[index]) > 0.01) {
          row.aspects[index] = aspect;
          const layout = layoutStrip(row.aspects, row.cardH);
          row.widths = layout.widths;
          row.starts = layout.starts;
          row.loopLen = layout.loopLen;
        }
      }
      active.uploadVideo(key, video);
    };

    const draw = (now: number) => {
      frame = 0;
      if (disposed || !renderer) return;
      scrollTop = readScrollTop();
      const viewportTop = scrollTop - stageTop;
      canvas.style.transform = `translate3d(0, ${viewportTop - overscan}px, 0)`;

      cards.length = 0;
      let rolling = false;
      let moving = false;
      let videosLive = false;
      const radius = wide ? 24 : 18;
      const cullTop = viewportTop - overscan - 80;
      const cullBottom = viewportTop + viewH + overscan + 80;
      const viewBottom = viewportTop + viewH;

      for (let r = 0; r < rowList.length; r++) {
        const row = rowList[r];
        if (Math.abs(row.velocity) > 0.02 || row.offset < 0) moving = true;
        if (row.cardH <= 0 || row.widths.length === 0) continue;
        const rowBottom = row.rowTop + row.cardH;
        if (rowBottom < cullTop || row.rowTop > cullBottom) {
          for (let v = 0; v < row.videos.length; v++) {
            const video = row.videos[v];
            if (video && !video.paused) video.pause();
          }
          continue;
        }

        const inViewport = rowBottom >= viewportTop && row.rowTop <= viewBottom;
        const firstW = row.widths[0] ?? row.cardH * WORK_FALLBACK_ASPECT;
        const axisX = row.rowLeft + row.firstLeft + firstW / 2;
        const cyl = cylinderConstants(axisX, viewW, firstW);
        const roll = rollAmount(row, now, viewportTop);
        if (roll > 0.001) rolling = true;
        const rollShift = roll * (cyl.radius * WORK_MAX_THETA + axisX + firstW);
        const rowOffsetY =
          viewH / 2 - (row.rowTop - viewportTop + row.cardH / 2);
        const origin = row.offset + firstW / 2;
        const minS = -axisX - 2.5 * row.cardH;
        const maxS = cyl.radius + 2.5 * row.cardH;
        const preloadMaxS = maxS + row.cardH;
        const firstLoop = Math.max(
          0,
          Math.floor((origin + minS) / row.loopLen),
        );
        const lastLoop = Math.max(
          0,
          Math.floor((origin + maxS) / row.loopLen),
        );

        let anyVisible = false;
        for (let loop = firstLoop; loop <= lastLoop; loop++) {
          for (let index = 0; index < row.shots.length; index++) {
            const width = row.widths[index];
            const center =
              loop * row.loopLen +
              row.starts[index] +
              width / 2 -
              origin +
              rollShift;
            if (center + width / 2 < minS || center - width / 2 > preloadMaxS) {
              continue;
            }
            const shot = row.shots[index];
            const key = textureKey(shot);
            if (shot.kind === "video") {
              if (inViewport) syncVideo(row, index, key);
            } else {
              enqueueImage(row, index, key);
            }
            if (center - width / 2 > maxS) continue;
            anyVisible = true;
            cards.push({
              centerS: center,
              width,
              height: row.cardH,
              radius,
              smoothing: 0.6,
              axisX,
              rowOffsetY,
              radiusCyl: cyl.radius,
              distance: cyl.distance,
              textureKey: renderer.hasTexture(key) ? key : null,
            });
          }
        }

        for (let v = 0; v < row.videos.length; v++) {
          const video = row.videos[v];
          if (!video) continue;
          if (inViewport && anyVisible && !reduceMotion) {
            if (video.paused) void video.play().catch(() => {});
            if (video.readyState >= 2) videosLive = true;
          } else if (!video.paused) {
            video.pause();
          }
        }
      }

      renderer.draw(cards);
      stage.dataset.renderer = renderer.backend;
      stage.dataset.webgl = "ready";

      if (rolling || moving || drag || videosLive) requestDraw();
    };

    const stopSpring = () => {
      if (springFrame) window.cancelAnimationFrame(springFrame);
      springFrame = 0;
    };

    const startMouseInertia = (row: RowRuntime) => {
      stopSpring();
      let last = performance.now();
      const step = (now: number) => {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        row.offset = Math.max(0, row.offset + row.velocity * dt * 1000);
        row.velocity *= Math.exp(-5.2 * dt);
        requestDraw();
        if (row.offset > 0 && Math.abs(row.velocity) > 0.02) {
          springFrame = window.requestAnimationFrame(step);
        } else {
          row.velocity = 0;
          springFrame = 0;
        }
      };
      springFrame = window.requestAnimationFrame(step);
    };

    const startTouchSnap = (row: RowRuntime, velocity: number) => {
      stopSpring();
      let index = nearestCardIndex(
        row,
        Math.max(0, row.offset + (1000 * velocity) / 5.2),
      );
      const targetGuess = cardStart(row, index);
      if (velocity > 0.25 && targetGuess <= row.offset) index += 1;
      if (velocity < -0.25 && targetGuess >= row.offset) index -= 1;
      index = Math.max(0, index);
      const target = cardStart(row, index);
      const start = performance.now();
      const r = row.offset - target;
      const o = 1000 * velocity + 11 * r;
      const step = (now: number) => {
        const t = Math.max(0, now - start) / 1000;
        const value = (r + o * t) * Math.exp(-11 * t);
        const settled = t > 0.2 && Math.abs(value) < 0.3;
        row.offset = settled ? target : Math.max(0, target + value);
        row.velocity = settled ? 0 : velocity;
        requestDraw();
        if (!settled) springFrame = window.requestAnimationFrame(step);
        else springFrame = 0;
      };
      springFrame = window.requestAnimationFrame(step);
    };

    const onPointerDown = (event: PointerEvent) => {
      const hit = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-work-hit]",
      );
      if (!hit) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const rowId = hit.dataset.workHit;
      const row = rowId ? rows.get(rowId) : null;
      if (!row) return;
      stopSpring();
      row.velocity = 0;
      drag = {
        rowId: row.id,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startOffset: row.offset,
        lastX: event.clientX,
        lastTime: performance.now(),
        velocity: 0,
        dragging: event.pointerType === "mouse",
        touch: event.pointerType !== "mouse",
      };
      if (drag.dragging) hit.setPointerCapture(event.pointerId);
      hit.classList.add("is-grabbing");
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const row = rows.get(drag.rowId);
      if (!row) return;
      if (!drag.dragging) {
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        if (Math.hypot(dx, dy) < 6) return;
        if (Math.abs(dy) >= Math.abs(dx)) {
          drag = null;
          return;
        }
        drag.dragging = true;
        drag.startX = event.clientX;
        drag.startOffset = row.offset;
        drag.lastX = event.clientX;
        drag.lastTime = performance.now();
        (event.target as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
      }
      const now = performance.now();
      const dt = Math.max(now - drag.lastTime, 1);
      const dx = event.clientX - drag.lastX;
      drag.velocity = 0.5 * drag.velocity + 0.5 * (-dx / dt);
      drag.lastX = event.clientX;
      drag.lastTime = now;
      const next = drag.startOffset - (event.clientX - drag.startX);
      row.offset = next >= 0 ? next : drag.touch ? 0.3 * next : 0;
      row.velocity = drag.velocity;
      requestDraw();
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const row = rows.get(drag.rowId);
      const current = drag;
      drag = null;
      document
        .querySelectorAll<HTMLElement>("[data-work-hit]")
        .forEach((node) => node.classList.remove("is-grabbing"));
      if (!row || !current.dragging) return;
      const stale = performance.now() - current.lastTime > 80;
      const velocity = stale ? 0 : current.velocity;
      if (current.touch) startTouchSnap(row, velocity);
      else if (Math.abs(velocity) > 0.08) startMouseInertia(row);
      else row.velocity = 0;
      requestDraw();
    };

    const onWheel = (event: WheelEvent) => {
      const hit = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-work-hit]",
      );
      if (!hit) return;
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const shift = event.shiftKey && Math.abs(event.deltaY) > 0;
      if (!horizontal && !shift) return;
      const row = hit.dataset.workHit ? rows.get(hit.dataset.workHit) : null;
      if (!row) return;
      event.preventDefault();
      stopSpring();
      const delta = horizontal ? event.deltaX : event.deltaY;
      row.offset = Math.max(0, row.offset + delta);
      row.velocity = 0;
      requestDraw();
    };

    const onMedia = (event: Event) => {
      const node = event.target as HTMLImageElement | HTMLVideoElement;
      const index = Number(node.dataset.shotIndex);
      const section = node.closest("section");
      const project = projects.find(
        (item) => section?.id === `work-${item.slug}`,
      );
      const row = project ? rows.get(project.id) : null;
      if (!row || !Number.isFinite(index)) return;
      const width =
        node instanceof HTMLVideoElement ? node.videoWidth : node.naturalWidth;
      const height =
        node instanceof HTMLVideoElement ? node.videoHeight : node.naturalHeight;
      if (width > 0 && height > 0) {
        row.aspects[index] = width / height;
        measure();
      }
      requestDraw();
    };

    ensureRows();

    const boot = async () => {
      try {
        const forceWebGl2 =
          new URLSearchParams(window.location.search).get("gl") === "1";
        const created = await WorkGalleryRenderer.create(canvas, forceWebGl2);
        if (disposed) {
          created.renderer.dispose();
          return;
        }
        renderer = created.renderer;
        canvas = created.canvas;
        canvasRef.current = canvas;
      } catch {
        try {
          const created = await WorkGalleryRenderer.create(canvas, true);
          if (disposed) {
            created.renderer.dispose();
            return;
          }
          renderer = created.renderer;
          canvas = created.canvas;
        } catch {
          stage.dataset.webgl = "fallback";
          return;
        }
      }
      measure();
      rollStart = performance.now();
      requestDraw();
    };

    void boot();

    const onScroll = () => {
      if (disposed || !renderer) return;
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      draw(performance.now());
    };
    const onResize = () => {
      measure();
      requestDraw();
    };
    const resize = new ResizeObserver(onResize);
    resize.observe(stage);
    resize.observe(scroller);
    const contentNode = stage.querySelector<HTMLElement>(".work-gallery__content");
    if (contentNode) resize.observe(contentNode);
    void document.fonts?.ready.then(() => {
      if (disposed) return;
      measure();
      requestDraw();
    });
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    wideMedia.addEventListener("change", onResize);
    stage.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.querySelectorAll("video").forEach((node) => {
      node.addEventListener("loadedmetadata", onMedia);
    });

    return () => {
      disposed = true;
      stopSpring();
      if (frame) window.cancelAnimationFrame(frame);
      resize.disconnect();
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      wideMedia.removeEventListener("change", onResize);
      stage.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      stage.removeEventListener("wheel", onWheel);
      stage.querySelectorAll("video").forEach((node) => {
        node.removeEventListener("loadedmetadata", onMedia);
      });
      renderer?.dispose();
    };
  }, [projects]);

  return (
    <div ref={stageRef} className="work-gallery" data-webgl="fallback">
      <canvas
        ref={canvasRef}
        className="work-gallery__canvas"
        aria-hidden="true"
      />
      <div className="work-gallery__content">
        {projects.map((project) => (
          <section
            key={project.id}
            id={`work-${project.slug}`}
            className="work-project"
          >
            <div className="work-project__copy">
              <h2>{project.title}</h2>
            </div>
            <div
              className="work-strip"
              data-work-hit={project.id}
              role="region"
              aria-roledescription="carousel"
            >
              <div
                className="work-strip__probe"
                data-work-probe=""
                aria-hidden="true"
              />
              <div className="work-strip__media" aria-hidden="true">
                {project.shots.map((shot, index) =>
                  shot.kind === "video" ? (
                    <video
                      key={`${shot.src}-${index}`}
                      data-shot-index={index}
                      src={`/api/work-texture?src=${encodeURIComponent(shot.src)}`}
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      crossOrigin="anonymous"
                    />
                  ) : null,
                )}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
