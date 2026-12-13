"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Deterministic 0..1 noise, so server and client render the same letters.
const noise = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

const MEMORIES = [
  "Prefers TypeScript over JavaScript",
  "Writes for a non-technical audience",
  "Likes short, direct answers",
  "Works in Europe/Berlin time",
  "Uses Postgres for every project",
  "Wants sources linked in answers",
  "Reviews pull requests on Fridays",
  "Calls the launch Project Fern",
];
const SHOWN = 3;
const MEMORY_EVERY_MS = 3200;
const BLOW_MS = 900;

type Slot = { key: number; text: string; leaving: boolean };

// Three fixed slots, so the card never changes height. Every few seconds a
// random memory blows away letter by letter and a new one settles in its place.
export function MemoryFeed() {
  const [slots, setSlots] = useState<Slot[]>(() =>
    MEMORIES.slice(0, SHOWN).map((text, key) => ({ key, text, leaving: false })),
  );
  const current = useRef(slots);
  const next = useRef(SHOWN);

  useEffect(() => {
    if (reducedMotion()) return;
    const timers: number[] = [];
    const update = (i: number, slot: Partial<Slot>) => {
      current.current = current.current.map((m, j) => (j === i ? { ...m, ...slot } : m));
      setSlots(current.current);
    };
    const tick = window.setInterval(() => {
      const i = Math.floor(Math.random() * SHOWN);
      update(i, { leaving: true });
      timers.push(
        window.setTimeout(() => {
          // Skip memories already on screen.
          let n = next.current;
          while (current.current.some((m) => m.text === MEMORIES[n % MEMORIES.length])) n++;
          next.current = n + 1;
          update(i, { key: SHOWN + n, text: MEMORIES[n % MEMORIES.length], leaving: false });
        }, BLOW_MS),
      );
    }, MEMORY_EVERY_MS);
    return () => {
      window.clearInterval(tick);
      timers.forEach(window.clearTimeout);
    };
  }, []);

  return (
    <ul className="space-y-2">
      {slots.map((m) => (
        <li
          key={m.key}
          className="flex items-center gap-2.5 rounded-chip bg-surface-dim px-3 py-2.5 text-[13px] text-body"
        >
          <span
            className={`size-1.5 shrink-0 rounded-full bg-sky transition-opacity duration-500 ${
              m.leaving ? "opacity-0" : ""
            }`}
          />
          <span className={`min-w-0 ${m.key >= SHOWN ? "memory-in" : ""}`}>
            <BlowText text={m.text} leaving={m.leaving} seed={m.key * 97} />
          </span>
        </li>
      ))}
    </ul>
  );
}

// Each letter drifts off to the right like sand in the wind when `leaving`.
function BlowText({ text, leaving, seed }: { text: string; leaving: boolean; seed: number }) {
  let n = 0;
  return (
    <>
      {text.split(" ").map((word, w) => (
        <Fragment key={w}>
          {w > 0 && " "}
          <span className="inline-block whitespace-nowrap">
          {[...word].map((ch) => {
            const k = n++;
            const r = (a: number) => noise(seed + k * 7 + a);
            return (
              <span
                key={k}
                className="inline-block transition-[transform,opacity,filter] duration-700 ease-in"
                style={
                  leaving
                    ? {
                        transform: `translate(${40 + r(1) * 90}px, ${-28 + r(2) * 30}px) rotate(${-40 + r(3) * 80}deg)`,
                        opacity: 0,
                        filter: "blur(2px)",
                        transitionDelay: `${k * 14}ms`,
                      }
                    : undefined
                }
              >
                {ch}
              </span>
            );
          })}
          </span>
        </Fragment>
      ))}
    </>
  );
}

const SKILLS = ["Code review", "Explain simply", "Summarise a document", "Write SQL"];
const SPRITE_W = 32;
const SPRITE_H = 27;
const HOP_MS = 820;
const REST_MS = 1500;

// A small green sprite hops from skill to skill; the chip it lands on is the
// one in use. The sprite lives inside its chip, so layout changes carry it
// along; a hop only animates the jump, then the sprite moves to the new chip.
export function SkillHopper() {
  const [active, setActive] = useState(0);
  const sprite = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const chips = useRef<(HTMLSpanElement | null)[]>([]);
  const hop = useRef<Animation | undefined>(undefined);

  // The sprite has just been moved into the landing chip: drop the jump
  // before the browser paints, so it stays put.
  useLayoutEffect(() => {
    hop.current?.cancel();
    hop.current = undefined;
  }, [active]);

  useEffect(() => {
    if (reducedMotion()) return;
    let timer = 0;
    let from = 0;
    const jump = () => {
      const to = (from + 1 + Math.floor(Math.random() * (SKILLS.length - 1))) % SKILLS.length;
      const a = chips.current[from]?.getBoundingClientRect();
      const b = chips.current[to]?.getBoundingClientRect();
      if (!a || !b || !sprite.current) return;
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top - a.top;
      const apex = Math.min(0, dy) - 30;
      if (face.current) face.current.style.transform = dx < 0 ? "scaleX(-1)" : "";
      const t = (x: number, y: number, sx = 1, sy = 1) => `translate(${x}px, ${y}px) scale(${sx}, ${sy})`;
      hop.current = sprite.current.animate(
        [
          { transform: t(0, 0), offset: 0 },
          { transform: t(0, 0, 1.18, 0.8), offset: 0.14, easing: "ease-out" },
          { transform: t(dx / 2, apex, 0.92, 1.1), offset: 0.52, easing: "cubic-bezier(.55,0,.85,.4)" },
          { transform: t(dx, dy, 0.95, 1.06), offset: 0.86 },
          { transform: t(dx, dy, 1.2, 0.78), offset: 0.93, easing: "ease-out" },
          { transform: t(dx, dy), offset: 1 },
        ],
        { duration: HOP_MS, fill: "forwards" },
      );
      hop.current.finished
        .then(() => {
          from = to;
          setActive(to);
          timer = window.setTimeout(jump, REST_MS);
        })
        .catch(() => {});
    };
    timer = window.setTimeout(jump, REST_MS);
    return () => {
      window.clearTimeout(timer);
      hop.current?.cancel();
    };
  }, []);

  return (
    <>
      <div className="mt-8 flex flex-wrap gap-x-2 gap-y-7">
        {SKILLS.map((s, i) => (
          <span
            key={s}
            ref={(el) => {
              chips.current[i] = el;
            }}
            className={`relative rounded-chip border px-3 py-2 text-[13px] font-medium transition-colors duration-300 ${
              i === active ? "z-10 border-ink bg-ink text-white" : "border-line bg-surface-dim text-muted"
            }`}
          >
            {s}
            {i === active && (
              <span
                aria-hidden
                className="pointer-events-none absolute bottom-[calc(100%-4px)] left-1/2"
                style={{ marginLeft: -SPRITE_W / 2 }}
              >
                <div ref={sprite} className="origin-bottom">
                  <div ref={face}>
                    <Sprout />
                  </div>
                </div>
              </span>
            )}
          </span>
        ))}
      </div>
      <p className="mt-4 truncate text-[12.5px] text-subtle">
        Using <span className="font-medium text-ink">{SKILLS[active]}</span> for this reply
      </p>
    </>
  );
}

// 13x11 pixel art: a green sprout with a leaf, blinking eyes and stepping feet.
const BODY = [
  "......ll.....",
  ".....lld.....",
  "...ddddddd...",
  "..dgggggggd..",
  ".dgggggggggd.",
  ".dg..ggg..gd.",
  ".dg..ggg..gd.",
  ".dgggggggggd.",
  ".dpggdddggpd.",
  "..dgggggggd..",
];
const EYES = [
  [3, 5], [3, 6], [8, 5], [8, 6],
];
const FEET = ["..dd.d.d.dd..", "...dd.d.dd..."];
const COLOR: Record<string, string> = { l: "#8fd14f", d: "#2f6b26", g: "#5cbf4a", p: "#ff9db0" };

function Sprout() {
  const px = (row: string, y: number) =>
    [...row].map((c, x) => (COLOR[c] ? <rect key={x} x={x} y={y} width="1" height="1" fill={COLOR[c]} /> : null));
  return (
    <svg width={SPRITE_W} height={SPRITE_H} viewBox="0 0 13 11" shapeRendering="crispEdges" className="block">
      {BODY.map((row, y) => (
        <g key={y}>{px(row, y)}</g>
      ))}
      <g className="sprite-eyes">
        {EYES.map(([x, y]) => (
          <rect key={`${x}${y}`} x={x} y={y} width="1" height="1" fill="#ffffff" />
        ))}
        {EYES.map(([x, y]) => (
          <rect key={`b${x}${y}`} x={x + 1} y={y} width="1" height="1" fill="#16301a" />
        ))}
      </g>
      <g className="sprite-feet-a">{px(FEET[0], 10)}</g>
      <g className="sprite-feet-b">{px(FEET[1], 10)}</g>
    </svg>
  );
}
