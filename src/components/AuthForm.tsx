"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function AuthForm({ mode }: { mode: "signup" | "login" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    });
    setBusy(false);
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error?.message ?? "Something went wrong");
      return;
    }
    router.push(mode === "signup" ? "/profile" : "/");
    router.refresh();
  }

  const isSignup = mode === "signup";
  return (
    <main className="mx-auto max-w-sm p-8">
      <h1 className="mb-6 text-2xl font-semibold">{isSignup ? "Create your Twiggy account" : "Log in to Twiggy"}</h1>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        {isSignup && <input name="name" placeholder="Name" required className="rounded border p-2" />}
        <input name="email" type="email" placeholder="Email" required className="rounded border p-2" />
        <input name="password" type="password" placeholder="Password (8+ characters)" required minLength={isSignup ? 8 : 1} className="rounded border p-2" />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="rounded bg-orange-600 p-2 font-medium text-white disabled:opacity-50">
          {busy ? "Please wait…" : isSignup ? "Sign up" : "Log in"}
        </button>
      </form>
      <p className="mt-4 text-sm">
        {isSignup ? (
          <>Have an account? <Link href="/login" className="underline">Log in</Link></>
        ) : (
          <>New here? <Link href="/signup" className="underline">Sign up</Link></>
        )}
      </p>
    </main>
  );
}
