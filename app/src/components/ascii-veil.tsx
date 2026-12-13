"use client";

import { useEffect, useRef } from "react";

const CELL = 10; // CSS px per glyph
const RAMP = " .:+xX0S8#@"; // dim to bright
const FRAME_MS = 33; // ~30fps is plenty for a slow glow
const RADIUS = 70; // scramble radius around the pointer, CSS px
const COOL = 0.9; // how fast scrambled glyphs calm down, per frame

// Deterministic 0..1 noise per cell, for a fixed grain.
const grain = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

// Soft glows drawn in ASCII over a photo: brightest at the top, drifting
// slowly, with characters picked by brightness. Glyphs near the pointer
// scramble and light up, then settle back.
export function AsciiVeil() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cols = 0;
    let rows = 0;
    let heat = new Float32Array(0);
    let frame = 0;
    let last = 0;
    let visible = false;
    const start = performance.now();
    const pointer = { x: 0, y: 0, on: false };

    const draw = (now: number) => {
      const t = still ? 0 : (now - start) / 1000;
      ctx.clearRect(0, 0, cols * CELL, rows * CELL);
      for (let r = 0; r < rows; r++) {
        const v = r / rows;
        const fall = (1 - v) ** 1.1;
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          const u = c / cols;
          // Two slow sine fields make the glow drift and breathe.
          const n =
            0.5 +
            0.3 * Math.sin(u * 5.1 + t * 0.35) * Math.cos(v * 3.7 - t * 0.27) +
            0.2 * Math.sin((u + v) * 3.3 - t * 0.42);
          // Sharpen the field so glows stand out from empty patches.
          let glow = fall * 1.6 * Math.max(0, n) ** 1.5 + (grain(i) - 0.5) * 0.1;

          if (pointer.on) {
            const ox = c * CELL + CELL / 2 - pointer.x;
            const oy = r * CELL + CELL / 2 - pointer.y;
            const d2 = ox * ox + oy * oy;
            if (d2 < RADIUS * RADIUS) heat[i] = Math.max(heat[i], 1 - Math.sqrt(d2) / RADIUS);
          }
          const h = heat[i];
          let ch: string;
          if (h > 0.04 && Math.random() < h + 0.2) {
            ch = RAMP[4 + Math.floor(Math.random() * (RAMP.length - 4))];
            glow = Math.max(glow, 0.35) + h * 0.4;
          } else {
            ch = RAMP[Math.floor(Math.min(1, Math.max(0, glow)) * (RAMP.length - 1))];
          }
          heat[i] = h * COOL;
          if (ch === " ") continue;
          ctx.globalAlpha = Math.min(1, 0.28 + Math.max(0, glow) * 0.85);
          ctx.fillText(ch, c * CELL + CELL / 2, r * CELL + CELL / 2);
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < FRAME_MS) return;
      last = now;
      draw(now);
    };
    const play = () => {
      if (!still && !frame && visible) frame = requestAnimationFrame(loop);
    };
    const pause = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `600 ${CELL + 1}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      cols = Math.ceil(width / CELL);
      rows = Math.ceil(height / CELL);
      heat = new Float32Array(cols * rows);
      draw(performance.now());
    };

    // Listen on the window: text and cards layered over the photo would
    // otherwise swallow the pointer before it reaches the canvas.
    const onMove = (e: PointerEvent) => {
      if (!visible) return;
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.on = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= r.width && pointer.y <= r.height;
    };
    const onLeave = () => {
      pointer.on = false;
    };
    // A lifted finger leaves no hover behind.
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") onLeave();
    };
    if (!still) {
      addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      addEventListener("pointerup", onUp);
      addEventListener("pointercancel", onLeave);
    }

    const sizer = new ResizeObserver(resize);
    sizer.observe(canvas);
    // Stop drawing while the photo is scrolled out of view.
    const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) play();
      else pause();
    });
    seen.observe(canvas);

    return () => {
      pause();
      sizer.disconnect();
      seen.disconnect();
      removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onLeave);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}
