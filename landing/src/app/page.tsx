import Image from "next/image";
import type { ReactNode } from "react";
import { AsciiVeil } from "./ascii-veil";
import { MemoryFeed, SkillHopper } from "./feature-cards";
import { ParticleText } from "./particle-text";
import { StepNav } from "./step-nav";

// Auth lives entirely in the product app, on its own origin. Landing only
// points at it.
const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001";

// Small accents come from the Super Visuals backgrounds library in Figma.
const stoneArch = "/backgrounds/stone-arch.webp";
const meadowBench = "/backgrounds/meadow-bench.webp";
const sunsetArch = "/backgrounds/sunset-arch.webp";
// Full-width photos need Retina-size sources, so they are Unsplash-licensed
// originals served from Unsplash's CDN, which resizes them per device.
const unsplash = (id: string) => `https://images.unsplash.com/${id}?auto=format`;
const rollingHills = unsplash("photo-1771556708464-ffda8c4a3a1e");
const brightHill = unsplash("photo-1678070803622-226b432921d5");
const goldenHills = unsplash("photo-1678070803357-162cfc1d63bd");

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <Nav />
      <main className="flex-1">
        <Hero />
        <Features />
        <HowItWorks />
        <Security />
        <Faq />
        <ClosingBand />
      </main>
      <Footer />
    </div>
  );
}

function Snowflake({ className = "size-5" }: { className?: string }) {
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

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden className="size-4">
      <path
        d="M3 8h10M9 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-chip bg-surface-container px-3 py-1.5 text-[13px] font-medium leading-4 tracking-[-0.01em] text-body">
      {children}
    </span>
  );
}

function Wordmark() {
  return (
    <a
      href="#top"
      className="flex items-center gap-1.5 text-[26px] font-medium tracking-[-0.04em] text-ink"
    >
      <Snowflake className="size-6" />
      frostai
    </a>
  );
}

function Nav() {
  const links = [
    ["Features", "#features"],
    ["How it works", "#how"],
    ["Security", "#security"],
    ["FAQ", "#faq"],
  ];
  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md">
      <nav className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between px-6 md:px-12">
        <Wordmark />
        <ul className="hidden items-center gap-9 text-[15px] text-body md:flex">
          {links.map(([label, href]) => (
            <li key={href}>
              <a href={href} className="transition-colors hover:text-ink">
                {label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-5 text-[15px]">
          <a
            href={appUrl}
            className="hidden text-subtle transition-colors hover:text-ink sm:block"
          >
            Sign in
          </a>
          <a
            href={appUrl}
            className="btn-ink flex h-11 items-center rounded-control px-[18px] font-medium"
          >
            Start free
          </a>
        </div>
      </nav>
    </header>
  );
}

/** The conversion surface: looks like the app's composer, opens the app. */
function AskPill() {
  return (
    <a
      href={appUrl}
      className="group mx-auto flex w-full max-w-[600px] items-center gap-3 rounded-[24px] border border-line-warm bg-white p-1.5 pl-6 shadow-float"
    >
      <span className="flex-1 truncate text-left text-[17px] text-faint">
        Ask <span className="hidden sm:inline">frostai </span>anything...
      </span>
      <span className="btn-ink flex h-[52px] shrink-0 items-center gap-2 rounded-control px-6 text-[17px] font-medium">
        Start chatting
      </span>
    </a>
  );
}

function Hero() {
  return (
    <section id="top" className="relative overflow-hidden">
      <div className="relative z-10 mx-auto flex max-w-[1280px] flex-col items-center px-6 pt-12 text-center md:pt-16">
        <div className="flex flex-wrap justify-center gap-2.5">
          <Badge>
            <span className="size-2 rounded-full bg-grass" />
            Powered by Claude
          </Badge>
          <Badge>
            <span className="size-2 rounded-full bg-sky" />
            Remembers across chats
          </Badge>
        </div>

        <h1 className="mt-8 max-w-[1000px] text-[44px] font-normal leading-[1.08] tracking-[-0.035em] text-balance text-ink sm:text-[64px] lg:text-[88px]">
          An assistant{" "}
          <PhotoPill
            shots={[
              { src: meadowBench, position: "30% 75%" },
              { src: brightHill, position: "50% 40%" },
              { src: goldenHills, position: "50% 55%" },
            ]}
          />{" "}
          that remembers what{" "}
          <PhotoPill
            delay="1.75s"
            shots={[
              { src: stoneArch, position: "50% 45%" },
              { src: rollingHills, position: "50% 60%" },
              { src: meadowBench, position: "70% 70%" },
            ]}
          />{" "}
          matters
        </h1>

        <p className="mt-7 max-w-[480px] text-lg leading-[1.5] text-body">
          Chat with Claude, keep your files in one library, and pick up every
          conversation where the last one left off.
        </p>

        <div className="mt-10 w-full">
          <AskPill />
        </div>
      </div>

      {/* Hills fill the lower half and fade up into the page. */}
      <div className="relative -mt-24 h-[340px] [mask-image:linear-gradient(to_bottom,transparent,black_35%,black_85%,transparent)] md:-mt-32 md:h-[440px]">
        <Image
          src={rollingHills}
          alt="Lush green rolling hills under a cloudy blue sky"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[50%_58%]"
        />
        <AsciiVeil />
      </div>
    </section>
  );
}

type Shot = { src: string; position: string };

// A photo pill inside the headline that slides up through three shots on a loop.
// The first shot is repeated at the end so the loop restarts without a jump.
function PhotoPill({
  shots,
  delay,
}: {
  shots: [Shot, Shot, Shot];
  delay?: string;
}) {
  return (
    <span
      aria-hidden
      className="relative inline-block h-[0.82em] w-[1.6em] translate-y-[0.08em] overflow-hidden rounded-full align-baseline shadow-lift"
    >
      <span
        className="pill-strip absolute top-0 left-0 flex h-[400%] w-full flex-col"
        style={{ animationDelay: delay }}
      >
        {[...shots, shots[0]].map((shot, i) => (
          <span key={i} className="relative block flex-1">
            <Image
              src={shot.src}
              alt=""
              fill
              sizes="160px"
              loading="eager"
              className="object-cover"
              style={{ objectPosition: shot.position }}
            />
          </span>
        ))}
      </span>
    </span>
  );
}

function SectionHead({
  badge,
  title,
  sub,
}: {
  badge: string;
  title: string;
  sub: string;
}) {
  return (
    <div className="reveal mx-auto flex max-w-[720px] flex-col items-center text-center">
      <Badge>{badge}</Badge>
      <h2 className="mt-5 text-[40px] font-normal leading-[1.1] tracking-[-0.03em] text-balance text-ink md:text-[56px]">
        {title}
      </h2>
      <p className="mt-4 text-lg leading-[1.5] text-subtle">{sub}</p>
    </div>
  );
}

function FeatureCard({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <article className="flex flex-col overflow-hidden rounded-card">
      <div className="flex min-h-[280px] items-end justify-center px-7 pt-7">
        {children}
      </div>
      <div className="p-7 pt-6">
        <h3 className="text-[22px] font-normal tracking-[-0.02em] text-ink">
          {title}
        </h3>
        <p className="mt-2 text-[15px] leading-[1.6] text-body">{body}</p>
      </div>
    </article>
  );
}

function MockWindow({ children }: { children: ReactNode }) {
  return (
    // The window rises out of the card: its lower edge fades out instead of
    // ending in a hard line.
    <div className="w-full rounded-t-[20px] border border-b-0 border-line bg-white p-4 pb-10 shadow-lift [mask-image:linear-gradient(to_bottom,black_72%,transparent)]">
      {children}
    </div>
  );
}

const FILE_COLORS: Record<string, string> = {
  pdf: "#e5484d",
  docx: "#2f6fe4",
  csv: "#2f9e44",
  pptx: "#f0712c",
  png: "#9b5de5",
  md: "#3f3f46",
};

// A small document with a folded corner, coloured by file type.
function FileIcon({ name }: { name: string }) {
  const ext = name.split(".").pop() ?? "";
  const color = FILE_COLORS[ext] ?? "#71717a";
  return (
    <svg width="24" height="28" viewBox="0 0 24 28" aria-hidden className="shrink-0">
      <path d="M4 1h11l7 7v17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2z" fill={color} />
      <path d="M15 1v5a2 2 0 0 0 2 2h5z" fill="#fff" fillOpacity=".45" />
      <text x="12" y="22" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#fff" fontFamily="inherit">
        {ext.toUpperCase()}
      </text>
    </svg>
  );
}

function Features() {
  const files = [
    ["Q3-board-update.pdf", "2.4 MB"],
    ["customer-interviews.docx", "880 KB"],
    ["pricing-model.csv", "64 KB"],
    ["roadmap-2027.pptx", "5.1 MB"],
    ["brand-moodboard.png", "3.3 MB"],
    ["api-notes.md", "12 KB"],
  ];

  return (
    <section id="features" className="mx-auto max-w-[1280px] scroll-mt-20 px-6 py-24 md:px-12 md:py-36">
      <SectionHead
        badge="What it does"
        title="Tell it once. It keeps it."
        sub="Three things that make every new chat feel like the tenth one."
      />
      {/* Reveal sits on a wrapper: the grid runs its own drift animation. */}
      <div className="reveal mt-16">
        <div className="feature-flow grid gap-4 md:grid-cols-3">
          <FeatureCard
            title="Memory that carries over"
            body="Facts about you and your work are saved as you chat, so you stop repeating yourself. See and delete them any time."
          >
            <MockWindow>
              <p className="text-[13px] font-medium text-subtle">Memories</p>
              <div className="mt-3">
                <MemoryFeed />
              </div>
            </MockWindow>
          </FeatureCard>

          <FeatureCard
            title="A library for your files"
            body="Drop in PDFs, docs and spreadsheets. They stay in your library and frostai searches them from any later conversation."
          >
            <MockWindow>
              <p className="text-[13px] font-medium text-subtle">Library</p>
              {/* Files flow down on a loop; the reel holds the list twice. */}
              <div className="mt-2 h-[150px] overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)]">
                <ul className="library-reel">
                  {[...files, ...files].map(([name, size], i) => (
                    <li
                      key={i}
                      aria-hidden={i >= files.length || undefined}
                      className="flex items-center justify-between gap-3 border-b border-line-soft py-2.5 text-[13px]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5 text-ink">
                        <FileIcon name={name} />
                        <span className="truncate">{name}</span>
                      </span>
                      <span className="shrink-0 text-faint">{size}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </MockWindow>
          </FeatureCard>

          <FeatureCard
            title="Skills you can teach"
            body="Save how you like a task done, once. frostai picks the right skill when the request calls for it."
          >
            <MockWindow>
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-medium text-subtle">Skills</p>
                <span className="rounded-full border border-dashed border-surface-container-high px-2.5 py-0.5 text-[12px] font-medium text-faint">
                  + Your own
                </span>
              </div>
              <SkillHopper />
            </MockWindow>
          </FeatureCard>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  {
    nav: "Before you ask",
    title: "Set it up once",
    body: "Sign in with a magic link, password or Google. Drop in your files and switch on a few skills, so frostai starts out knowing your work.",
    photo: rollingHills,
    position: "50% 60%",
  },
  {
    nav: "While you chat",
    title: "Ask like you would a colleague",
    body: "Pick a Claude model and ask. frostai brings in the right file, the right skill and what it remembers about you, then answers the way you like.",
    photo: brightHill,
    position: "50% 70%",
  },
  {
    nav: "After the chat",
    title: "It remembers for next time",
    body: "New facts from the conversation are saved as memories you can see and delete, so the next chat picks up where this one ended.",
    photo: goldenHills,
    position: "50% 55%",
  },
];

// A photo with a window resting on it, bleeding off the right and bottom edges.
function StepPanel({ photo, position, children }: { photo: string; position: string; children: ReactNode }) {
  return (
    <div className="relative mt-8 h-[540px] overflow-hidden rounded-card sm:h-[480px]">
      <Image src={photo} alt="" fill sizes="(min-width: 768px) 55vw, 100vw" className="object-cover" style={{ objectPosition: position }} />
      <AsciiVeil />
      <div className="absolute inset-0 top-12 left-6 flex flex-col rounded-tl-[22px] bg-white p-6 shadow-float sm:top-16 sm:left-16 sm:p-7">
        <div className="mb-6 flex gap-2">
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-3 rounded-full bg-line" />
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}

function SetupMock() {
  const uploads = [
    ["Q3-board-update.pdf", "2.4 MB"],
    ["customer-interviews.docx", "880 KB"],
    ["pricing-model.csv", "64 KB"],
  ];
  return (
    <>
      <p className="text-[13px] font-medium text-muted">Library</p>
      <ul className="mt-3 space-y-3">
        {uploads.map(([name, size], i) => (
          <li key={name} className="step-in flex items-center gap-3" style={{ animationDelay: `${i * 160}ms` }}>
            <FileIcon name={name} />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-3 text-[13.5px]">
                <span className="truncate text-ink">{name}</span>
                <span className="shrink-0 text-faint">{size}</span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-dim">
                <div className="upload-bar h-full rounded-full bg-grass" style={{ animationDelay: `${300 + i * 260}ms` }} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-7 text-[13px] font-medium text-muted">Skills</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {["Code review", "Summarise a document", "Write SQL"].map((s, i) => (
          <span key={s} className="skill-on rounded-chip border px-3 py-2 text-[13px] font-medium" style={{ animationDelay: `${1200 + i * 220}ms` }}>
            {s}
          </span>
        ))}
      </div>
    </>
  );
}

function ChatMock() {
  const answer = [
    "Revenue grew 18% on the quarter.",
    "Hiring is paused until January.",
    "The launch moves to March.",
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between border-b border-line-soft pb-3 text-[13px]">
        <span className="flex items-center gap-1.5 font-medium text-ink">
          <Snowflake className="size-4" /> frostai
        </span>
        <span className="rounded-chip bg-surface-container px-2.5 py-1 text-[12px] text-muted">Claude Sonnet</span>
      </div>
      <p className="step-in mt-4 max-w-[85%] self-end rounded-[16px] bg-surface-container px-4 py-2.5 text-[14px] text-ink">
        Summarise the board update for my team.
      </p>
      <div className="step-in mt-4 flex flex-wrap gap-1.5 text-[12px] text-muted" style={{ animationDelay: "350ms" }}>
        {["Q3-board-update.pdf", "Summarise a document", "2 memories"].map((c, i) => (
          <span key={c} className="flex items-center gap-1.5 rounded-full bg-surface-dim px-2.5 py-1 ring-1 ring-line">
            <span className={`size-1.5 rounded-full ${["bg-[#e5484d]", "bg-ink", "bg-sky"][i]}`} />
            {c}
          </span>
        ))}
      </div>
      <div className="mt-3 text-[14px] leading-[1.6] text-body">
        <p className="step-in" style={{ animationDelay: "650ms" }}>Here&apos;s the short version, plainly, as you prefer:</p>
        <ul className="mt-1 space-y-0.5">
          {answer.map((line, i) => (
            <li key={line} className="step-in" style={{ animationDelay: `${900 + i * 280}ms` }}>
              - {line}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-auto mb-1 flex items-center justify-between rounded-control border border-line-warm px-4 py-3 text-[14px] text-faint">
        Reply...
        <span className="btn-ink grid size-8 place-items-center rounded-[10px]">
          <Arrow />
        </span>
      </div>
    </div>
  );
}

function MemoryMock() {
  const saved = [
    ["Prefers short, plain summaries", "M5 12.5l4.5 4.5L19 7.5"],
    ["Team launch moves to March", "M12 5v14M5 12h14"],
    ["Shares updates with leadership", "M12 5v14M5 12h14"],
  ];
  return (
    <>
      <p className="text-[20px] tracking-[-0.02em] text-ink">Board update summary</p>
      <p className="mt-3 text-[14px] leading-[1.6] text-faint">
        Revenue grew 18% on the quarter. Hiring is paused until January. The launch moves to March.
      </p>
      <div className="absolute inset-x-0 bottom-0 rounded-tl-[22px] border-t border-line bg-white px-6 pt-5 pb-6 shadow-[0_-12px_32px_-20px_rgb(9_9_11/0.25)] sm:px-7">
        <p className="text-[13px] font-medium text-muted">Saved to memory</p>
        <ul className="mt-2 divide-y divide-line-soft">
          {saved.map(([text, icon], i) => (
            <li key={text} className="step-in flex items-center gap-3.5 py-3" style={{ animationDelay: `${300 + i * 280}ms` }}>
              <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[#eef6e2] text-[#3d7a2c]">
                <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={icon} />
                </svg>
              </span>
              <span className="text-[15px] text-ink">{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function HowItWorks() {
  const mocks = [<SetupMock key="1" />, <ChatMock key="2" />, <MemoryMock key="3" />];
  return (
    <section id="how" className="mx-auto max-w-[1280px] scroll-mt-20 px-6 pb-24 md:px-12 md:pb-36">
      <div className="grid gap-x-16 md:grid-cols-[4fr_7fr]">
        <div className="md:row-span-2">
          <StepNav labels={STEPS.map((s) => s.nav)} />
        </div>
        <div className="reveal">
          <Badge>How it works</Badge>
          <h2 className="mt-5 text-[40px] font-normal leading-[1.1] tracking-[-0.03em] text-ink md:text-[56px]">
            Up and running in a minute, and better every chat.
          </h2>
        </div>
        <div className="mt-20 space-y-24 md:mt-28 md:space-y-36">
          {STEPS.map((s, i) => (
            <div key={s.nav} id={`step-${i + 1}`} data-step className="scroll-mt-28">
              <p className="text-[13px] font-medium text-faint md:hidden">{s.nav}</p>
              <h3 className="mt-1 text-[26px] font-normal tracking-[-0.02em] text-ink md:mt-0 md:text-[30px]">{s.title}</h3>
              <p className="mt-3 max-w-[560px] text-[16px] leading-[1.6] text-body">{s.body}</p>
              <StepPanel photo={s.photo} position={s.position}>
                {mocks[i]}
              </StepPanel>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// Status words are deliberate: change them only once an audit is done.
const COMPLIANCE = [
  { name: "ISO 27001", status: "In progress", dot: "bg-amber-500", emblem: "iso" },
  { name: "GDPR", status: "Designed for", dot: "bg-grass", emblem: "gdpr" },
] as const;

const PRACTICES = [
  {
    title: "Private by default",
    icon: "M12 3l7 3v5c0 4.5-3 8.3-7 9.5-4-1.2-7-5-7-9.5V6l7-3z",
    points: ["Row-level security on every table", "Only you can read your chats", "Verified token on every request"],
  },
  {
    title: "You stay in control",
    icon: "M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
    points: ["Delete any saved memory", "Remove skills you no longer use", "Files stored under your account only"],
  },
  {
    title: "Not training data",
    icon: "M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM9 9h6v6H9z",
    points: ["Runs on the Anthropic API", "API data isn't used to train Claude", "Your chats never train frostai"],
  },
  {
    title: "Memory in the open",
    icon: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    points: ["See every saved memory", "Know what shapes each reply", "Set your own system prompt"],
  },
];

function Emblem({ kind }: { kind: "iso" | "gdpr" }) {
  if (kind === "iso") {
    return (
      <svg viewBox="0 0 48 48" className="size-12 shrink-0" aria-hidden>
        <circle cx="24" cy="24" r="23" fill="#231a4b" />
        <circle cx="24" cy="24" r="19.5" fill="none" stroke="#fff" strokeOpacity=".35" />
        <text x="24" y="22" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff">ISO</text>
        <text x="24" y="32" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff">27001</text>
      </svg>
    );
  }
  // Twelve stars in a ring around the letters.
  return (
    <svg viewBox="0 0 48 48" className="size-12 shrink-0" aria-hidden>
      <circle cx="24" cy="24" r="23" fill="#1d3f9a" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <circle key={i} cx={24 + Math.sin(a) * 16.5} cy={24 - Math.cos(a) * 16.5} r="1.6" fill="#ffd23f" />;
      })}
      <text x="24" y="27" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">GDPR</text>
    </svg>
  );
}

function Security() {
  return (
    <section id="security" className="mx-auto max-w-[1280px] scroll-mt-20 px-6 py-24 md:px-12 md:py-32">
      <SectionHead
        badge="Security"
        title="Your data stays yours"
        sub="What you tell frostai is walled off to your account, and you can take it back at any time."
      />

      <div className="reveal mt-16 grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-card border border-line bg-surface-dim">
          <div className="p-7 md:p-9">
            <h3 className="text-[22px] tracking-[-0.02em] text-ink">Sign in your way</h3>
            <p className="mt-3 max-w-[440px] text-[15px] leading-[1.6] text-body">
              Magic link, password or Google. Every request to the API carries a
              verified token, so nothing is served without it.
            </p>
          </div>
          <div className="mt-auto grid grid-cols-3 border-t border-line">
            {["Magic link", "Password", "Google"].map((m, i) => (
              <div
                key={m}
                className={`flex items-center justify-center gap-2 py-7 text-[14px] font-medium text-ink ${i ? "border-l border-line" : ""}`}
              >
                {m === "Google" ? (
                  <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
                    <path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2-1.9 3.2-4.7 3.2-8z" />
                    <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
                    <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8l3.7-2.8z" />
                    <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="size-[18px] text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d={m === "Password" ? "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" : "M3 6h18v12H3zM3 7l9 6 9-6"} />
                  </svg>
                )}
                {m}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col rounded-card border border-line bg-surface-dim">
          <div className="p-7 md:p-9">
            <h3 className="text-[22px] tracking-[-0.02em] text-ink">Compliance, done properly</h3>
            <p className="mt-3 max-w-[440px] text-[15px] leading-[1.6] text-body">
              We are working toward ISO 27001 and built frostai around GDPR from the
              start: we keep only what the product needs, and you can see it.
            </p>
          </div>
          <div className="mt-auto grid gap-3 border-t border-line p-5 sm:grid-cols-2 md:p-7">
            {COMPLIANCE.map((c) => (
              <div key={c.name} className="flex items-center gap-4 rounded-[20px] border border-line bg-white p-4 shadow-float">
                <Emblem kind={c.emblem} />
                <div>
                  <p className="text-[16px] font-medium text-ink">{c.name}</p>
                  <p className="mt-1 flex items-center gap-1.5 font-mono text-[12.5px] text-muted">
                    <span className={`size-1.5 rounded-full ${c.dot}`} />
                    {c.status}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="reveal mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PRACTICES.map((p) => (
          <div key={p.title} className="rounded-card border border-line bg-surface-dim p-7">
            <h3 className="flex items-center gap-2.5 text-[18px] tracking-[-0.02em] text-ink">
              <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-body" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={p.icon} />
              </svg>
              {p.title}
            </h3>
            <ul className="mt-5 space-y-3">
              {p.points.map((pt) => (
                <li key={pt} className="flex gap-2.5 text-[14.5px] leading-[1.45] text-body">
                  <svg viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0 text-grass" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  {pt}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Faq() {
  const items = [
    [
      "Which AI model does frostai use?",
      "Claude, from Anthropic. You can pick which Claude model answers from the chat itself.",
    ],
    [
      "What does it remember about me?",
      "Short facts it learns while you chat, like preferences and context about your work. You can review and delete every memory in Settings.",
    ],
    [
      "What happens to the files I upload?",
      "They go into your private library. frostai can search them from any later conversation, so you only upload once.",
    ],
    [
      "What are skills?",
      "Named instructions for tasks you do often, like a code review checklist. frostai uses one when your request calls for it, and you can write your own.",
    ],
    [
      "Can I set how it talks to me?",
      "Yes. Add your own system prompt in Settings and it applies to every conversation.",
    ],
  ];
  return (
    <section id="faq" className="mx-auto grid max-w-[1280px] scroll-mt-20 gap-12 px-6 pb-24 md:grid-cols-2 md:px-12 md:pb-36">
      <div className="reveal">
        <h2 className="text-[56px] font-normal leading-none tracking-[-0.03em] text-ink">
          FAQ
        </h2>
        <p className="mt-4 text-lg text-subtle">The short answers.</p>
        <div className="mt-12 max-w-[320px] rounded-panel border border-line p-7">
          <p className="text-xl font-medium tracking-[-0.02em] text-ink">
            Easier to just try it?
          </p>
          <p className="mt-1.5 text-[15px] text-subtle">
            Sign in and ask your first question.
          </p>
          <a
            href={appUrl}
            className="btn-ink mt-5 inline-flex h-11 items-center gap-2 rounded-control px-[18px] text-[15px] font-medium"
          >
            Open frostai <Arrow />
          </a>
        </div>
      </div>
      <div className="reveal">
        {items.map(([q, a], i) => (
          <details
            key={q}
            open={i === 0}
            className="group border-b border-line-soft"
          >
            <summary className="flex cursor-pointer items-center justify-between gap-6 py-6 text-xl font-medium tracking-[-0.02em] text-ink">
              {q}
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-container text-ink transition-colors group-open:bg-ink group-open:text-white">
                <svg viewBox="0 0 16 16" aria-hidden className="size-3.5">
                  <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                    <path d="M3 8h10" />
                    <path d="M8 3v10" className="group-open:hidden" />
                  </g>
                </svg>
              </span>
            </summary>
            <p className="-mt-2 max-w-[480px] pb-6 text-base leading-[1.6] text-body">
              {a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

function ClosingBand() {
  return (
    <section className="px-3 pb-3 md:px-9 md:pb-9">
      <div className="relative overflow-hidden rounded-[36px] md:rounded-frame">
        <Image
          src={sunsetArch}
          alt="A stone arch on a flowered hill at sunset"
          fill
          sizes="100vw"
          className="object-cover object-[50%_55%]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/15 to-black/35" />
        <AsciiVeil />
        {/* Darkens the sun behind the headline so white text stays readable. */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_45%_40%_at_50%_50%,rgb(0_0_0/0.32),transparent)]" />
        <div className="reveal relative flex flex-col items-center px-6 py-28 text-center md:py-40">
          <h2 className="max-w-[760px] text-[40px] font-normal leading-[1.08] tracking-[-0.035em] text-balance text-white md:text-[64px]">
            Start a conversation that remembers
          </h2>
          <p className="mt-5 text-lg text-white/90">
            Your first chat is a click away.
          </p>
          <div className="mt-10 w-full">
            <AskPill />
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const links = [
    ["Features", "#features"],
    ["How it works", "#how"],
    ["Security", "#security"],
    ["FAQ", "#faq"],
  ];
  return (
    <footer className="mt-12 border-t border-line">
      <div className="mx-auto max-w-[1280px] px-6 pt-14 md:px-12">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <span className="flex items-center gap-1.5 text-[18px] font-medium tracking-[-0.03em] text-ink">
              <Snowflake className="size-5" /> frostai
            </span>
            <p className="mt-2 text-[14px] text-subtle">Your conversations, remembered.</p>
          </div>
          <nav className="flex flex-wrap gap-x-8 gap-y-3 text-[14px] text-body">
            {links.map(([label, href]) => (
              <a key={href} href={href} className="transition-colors hover:text-ink">
                {label}
              </a>
            ))}
            <a href={appUrl} className="font-medium text-ink transition-colors hover:text-grass">
              Start free
            </a>
          </nav>
        </div>
        {/* Hover the word to scatter it; it settles back on its own. */}
        <div className="mt-12 h-[110px] sm:h-[180px] md:h-[260px]">
          <ParticleText text="frostai" />
        </div>
        <p className="py-6 text-[13px] text-faint">
          © frostai. Built with Claude.
        </p>
      </div>
    </footer>
  );
}
