"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AsciiVeil } from "@/components/ascii-veil";
import { Snowflake } from "@/components/brand";
import { createClient } from "@/lib/supabase/client";

type Mode = "password" | "magic";

const card =
  "relative w-full max-w-[400px] rounded-card bg-surface p-8 shadow-float";
const field =
  "rounded-control border border-line-warm bg-surface px-4 py-3 text-[15px] text-ink outline-none placeholder:text-faint focus:border-faint";
const link = "self-start text-[14px] text-subtle underline-offset-4 transition-colors hover:text-ink hover:underline";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const requested = searchParams.get("next");
  const next =
    requested?.startsWith("/") && !requested.startsWith("//") ? requested : "/";

  const [mode, setMode] = useState<Mode>("password");
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(searchParams.get("error"));
  const [notice, setNotice] = useState<string | null>(null);

  const callback = (): string =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);

    const supabase = createClient();

    if (mode === "magic") {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: callback() },
      });
      setPending(false);
      if (error) setError(error.message);
      else setNotice(`Sign-in link sent to ${email}.`);
      return;
    }

    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: callback() },
      });
      setPending(false);
      if (error) {
        setError(error.message);
      } else if (data.session) {
        router.replace(next);
      } else {
        // Email confirmation is on, so there is no session yet.
        setNotice(`Confirm your address with the link sent to ${email}.`);
      }
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setPending(false);
    if (error) setError(error.message);
    else router.replace(next);
  }

  async function signInWithGoogle() {
    setPending(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback() },
    });
    // On success the browser leaves for Google, so only failures land here.
    if (error) {
      setError(error.message);
      setPending(false);
    }
  }

  return (
    <div className={card}>
      <span className="flex items-center gap-1.5 text-[20px] font-medium tracking-[-0.04em] text-ink">
        <Snowflake className="size-5" />
        frostai
      </span>
      <h1 className="mt-6 text-[30px] leading-[1.1] font-normal tracking-[-0.03em] text-ink">
        {isSignUp ? "Create an account" : "Welcome back"}
      </h1>
      <p className="mt-2 text-[15px] text-subtle">
        {isSignUp ? "Start a conversation that remembers." : "Pick up where you left off."}
      </p>

      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={pending}
        className="mt-7 flex h-12 w-full items-center justify-center gap-2.5 rounded-control border border-line-warm bg-surface text-[15px] font-medium text-ink transition-colors hover:bg-surface-container disabled:opacity-50"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
          <path
            fill="#4285F4"
            d="M23.5 12.3c0-.9-.1-1.5-.2-2.2H12v4.2h6.6a5.7 5.7 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.4-5.2 3.4-8.7Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3a7.2 7.2 0 0 1-10.7-3.8H1.3v3.1A12 12 0 0 0 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8Z"
          />
        </svg>
        Continue with Google
      </button>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[12.5px] text-faint">or</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-muted">
            Email
          </span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={field}
            placeholder="you@example.com"
          />
        </label>

        {mode === "password" && (
          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-muted">
              Password
            </span>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
              placeholder="••••••••"
            />
          </label>
        )}

        <button
          type="submit"
          disabled={pending}
          className="btn-ink mt-2 h-12 rounded-control text-[15px] font-medium"
        >
          {pending
            ? "Working…"
            : mode === "magic"
              ? "Email me a link"
              : isSignUp
                ? "Create account"
                : "Sign in"}
        </button>
      </form>

      {error && (
        <p className="mt-4 text-[14px] text-red-600 dark:text-red-400">{error}</p>
      )}
      {notice && (
        <p className="mt-4 text-[14px] text-grass">
          {notice}
        </p>
      )}

      <div className="mt-6 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => {
            setMode(mode === "password" ? "magic" : "password");
            setError(null);
            setNotice(null);
          }}
          className={link}
        >
          {mode === "password"
            ? "Sign in with a magic link instead"
            : "Use a password instead"}
        </button>
        {mode === "password" && (
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError(null);
              setNotice(null);
            }}
            className={link}
          >
            {isSignUp
              ? "Already have an account? Sign in"
              : "No account? Create one"}
          </button>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex flex-1 bg-surface p-3 font-sans md:p-4">
      {/* The landing page's closing photo and ASCII glow, framing the card. */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-[36px] p-5">
        <Image
          src="/backgrounds/sunset-arch.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-[50%_55%]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/15 to-black/35" />
        <AsciiVeil />
        {/* useSearchParams needs a boundary, otherwise the build bails out of
            prerendering this page. */}
        <Suspense fallback={<div className={card} />}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
