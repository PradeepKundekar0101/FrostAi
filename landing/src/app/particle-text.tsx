"use client";

import { useEffect, useRef } from "react";

const GAP = 4; // CSS px between sampled points
const DOT = 2.4;
const RADIUS = 90; // pointer push radius
const SPRING = 0.06;
const FRICTION = 0.86;
// Grass to deep green across the word, matching the page's greenery.
const COLORS = ["#8fd14f", "#6cc24a", "#5cbf4a", "#4aa63e", "#3f8f36", "#2f6b26"];

type P = { x: number; y: number; ox: number; oy: number; vx: number; vy: number; c: number };

// A word drawn in particles that fly in to form it and scatter from the pointer.
export function ParticleText({ text }: { text: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let parts: P[] = [];
    let w = 0;
    let h = 0;
    let frame = 0;
    let visible = false;
    const pointer = { x: -1e4, y: -1e4 };

    const build = () => {
      ({ width: w, height: h } = canvas.getBoundingClientRect());
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Draw the word once off-screen and keep every GAP-th opaque pixel.
      const font = getComputedStyle(canvas).fontFamily;
      const probe = document.createElement("canvas");
      probe.width = Math.ceil(w);
      probe.height = Math.ceil(h);
      const pc = probe.getContext("2d");
      if (!pc) return;
      let size = h * 0.95;
      pc.font = `500 ${size}px ${font}`;
      size = Math.min(size, (size * w * 0.98) / pc.measureText(text).width);
      pc.font = `500 ${size}px ${font}`;
      pc.textAlign = "center";
      pc.textBaseline = "middle";
      pc.fillText(text, w / 2, h / 2 + size * 0.04);
      const data = pc.getImageData(0, 0, probe.width, probe.height).data;

      parts = [];
      for (let y = 0; y < probe.height; y += GAP) {
        for (let x = 0; x < probe.width; x += GAP) {
          if (data[(y * probe.width + x) * 4 + 3] < 128) continue;
          const c = Math.min(COLORS.length - 1, Math.floor((x / w) * COLORS.length));
          // Start scattered so the word assembles when it scrolls into view.
          const sx = still ? x : Math.random() * w;
          const sy = still ? y : Math.random() * h;
          parts.push({ x: sx, y: sy, ox: x, oy: y, vx: 0, vy: 0, c });
        }
      }
      draw();
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      COLORS.forEach((color, c) => {
        ctx.fillStyle = color;
        for (const p of parts) if (p.c === c) ctx.fillRect(p.x, p.y, DOT, DOT);
      });
    };

    const step = () => {
      for (const p of parts) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < RADIUS * RADIUS) {
          const d = Math.sqrt(d2) || 1;
          const f = ((RADIUS - d) / RADIUS) * 6;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
        p.vx = (p.vx + (p.ox - p.x) * SPRING) * FRICTION;
        p.vy = (p.vy + (p.oy - p.y) * SPRING) * FRICTION;
        p.x += p.vx;
        p.y += p.vy;
      }
      draw();
      frame = visible ? requestAnimationFrame(step) : 0;
    };

    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
    };
    const leave = () => {
      pointer.x = pointer.y = -1e4;
    };

    const sizer = new ResizeObserver(() => document.fonts.ready.then(build));
    sizer.observe(canvas);
    const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !still && !frame) frame = requestAnimationFrame(step);
    });
    seen.observe(canvas);
    if (!still) {
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerleave", leave);
    }

    return () => {
      cancelAnimationFrame(frame);
      sizer.disconnect();
      seen.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, [text]);

  return <canvas ref={ref} aria-label={text} role="img" className="block h-full w-full font-sans" />;
}
