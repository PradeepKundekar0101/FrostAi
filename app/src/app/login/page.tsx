"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Mode = "password" | "magic";

const card =
  "w-full max-w-sm rounded-xl border border-black/10 bg-white p-6 dark:border-white/15 dark:bg-zinc-950";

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
      <h1 className="text-lg font-semibold tracking-tight text-black dark:text-zinc-50">
        {isSignUp ? "Create an account" : "Sign in"}
      </h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        frostai
      </p>

      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={pending}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-black/10 px-3 py-2 text-sm font-medium text-black transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:border-white/15 dark:text-zinc-50 dark:hover:bg-zinc-900"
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
        <span className="h-px flex-1 bg-black/10 dark:bg-white/15" />
        <span className="text-xs text-zinc-500 dark:text-zinc-400">or</span>
        <span className="h-px flex-1 bg-black/10 dark:bg-white/15" />
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Email
          </span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-black outline-none placeholder:text-zinc-400 focus:border-black/30 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:border-white/35"
            placeholder="you@example.com"
          />
        </label>

        {mode === "password" && (
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
              Password
            </span>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-black outline-none placeholder:text-zinc-400 focus:border-black/30 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:border-white/35"
              placeholder="••••••••"
            />
          </label>
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-1 rounded-lg bg-black px-3 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-zinc-50 dark:text-black"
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
        <p className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
      {notice && (
        <p className="mt-4 text-sm text-emerald-600 dark:text-emerald-400">
          {notice}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-1.5 text-sm">
        <button
          type="button"
          onClick={() => {
            setMode(mode === "password" ? "magic" : "password");
            setError(null);
            setNotice(null);
          }}
          className="self-start text-zinc-500 underline-offset-4 hover:underline dark:text-zinc-400"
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
            className="self-start text-zinc-500 underline-offset-4 hover:underline dark:text-zinc-400"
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
    <div className="flex flex-1 items-center justify-center bg-zinc-50 p-8 font-sans dark:bg-black">
      {/* useSearchParams needs a boundary, otherwise the build bails out of
          prerendering this page. */}
      <Suspense fallback={<div className={card} />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
