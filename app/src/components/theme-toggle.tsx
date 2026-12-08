"use client";

// The label is picked by CSS rather than React state: the theme is settled on
// <html> before paint, so a mounted check (and its flash) is not needed.
import { Moon, Sun } from "lucide-react";

export function ThemeToggle({ className = "" }: { className?: string }) {
  function toggle() {
    const root = document.documentElement;
    const dark = root.dataset.theme
      ? root.dataset.theme === "dark"
      : matchMedia("(prefers-color-scheme: dark)").matches;
    const next = dark ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Private mode or blocked storage: the choice just lasts this page.
    }
  }

  return (
    <button type="button" onClick={toggle} className={className}>
      <Moon aria-hidden className="size-4 shrink-0 dark:hidden" />
      <Sun aria-hidden className="hidden size-4 shrink-0 dark:block" />
      <span className="dark:hidden">Dark mode</span>
      <span className="hidden dark:inline">Light mode</span>
    </button>
  );
}
