"use client";

import { useEffect, useState } from "react";

// Sticky list of steps that follows the scroll: the step crossing the middle
// of the screen is active, and its underline fills as you read through it.
// Also marks each step with data-seen once it enters view, which starts its
// mock's entrance animation.
export function StepNav({ labels }: { labels: string[] }) {
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const steps = [...document.querySelectorAll<HTMLElement>("[data-step]")];
    let frame = 0;
    const update = () => {
      frame = 0;
      const mid = innerHeight / 2;
      let a = 0;
      steps.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        if (r.top < innerHeight * 0.9) el.dataset.seen = "";
        if (r.top < mid) a = i;
      });
      const r = steps[a]?.getBoundingClientRect();
      setActive(a);
      setProgress(r ? Math.min(1, Math.max(0, (mid - r.top) / r.height)) : 0);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <nav aria-label="How it works steps" className="sticky top-32 mt-16 hidden w-[240px] md:block">
      {labels.map((label, i) => (
        <a
          key={label}
          href={`#step-${i + 1}`}
          aria-current={i === active ? "step" : undefined}
          className={`relative block border-b border-line py-3.5 text-[15px] transition-colors duration-300 ${
            i === active ? "text-ink" : "text-faint hover:text-muted"
          }`}
        >
          {label}
          <span
            aria-hidden
            className="absolute -bottom-px left-0 h-0.5 bg-ink transition-[width] duration-150 ease-out"
            style={{ width: i === active ? `${Math.max(progress, 0.08) * 100}%` : 0 }}
          />
        </a>
      ))}
    </nav>
  );
}
