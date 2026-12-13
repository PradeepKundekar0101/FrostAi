import Link from "next/link";

// The snowflake mark and wordmark, the same as on the landing page.
export function Snowflake({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M12 2v20M4.93 7l14.14 10M4.93 17L19.07 7" />
      <path d="M9 4l3 2 3-2M9 20l3-2 3 2M3.5 10.5l3.5-.5-1.5-3.2M20.5 13.5l-3.5.5 1.5 3.2M3.5 13.5l3.5.5-1.5 3.2M20.5 10.5l-3.5-.5 1.5-3.2" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`flex items-center gap-1.5 text-[22px] font-medium tracking-[-0.04em] text-ink ${className}`}
    >
      <Snowflake className="size-5" />
      frostai
    </Link>
  );
}

/** Small grey label above a heading, as on the landing page. */
export function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex w-fit items-center gap-2 rounded-chip bg-surface-container px-3 py-1.5 text-[13px] leading-4 font-medium tracking-[-0.01em] text-body">
      {children}
    </span>
  );
}
