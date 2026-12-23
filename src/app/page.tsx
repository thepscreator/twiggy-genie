import Link from "next/link";
import { sessionUserId } from "@/lib/auth";

export default async function Home() {
  const userId = await sessionUserId();
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-3xl font-semibold">Twiggy Genie</h1>
      <p className="mt-2 text-gray-600">Order food by chatting.</p>
      <div className="mt-6 flex gap-3">
        {userId ? (
          <>
            <Link href="/chat" className="rounded bg-orange-600 px-4 py-2 text-white">Chat with Genie</Link>
            <Link href="/profile" className="rounded border px-4 py-2">Your profile</Link>
          </>
        ) : (
          <>
            <Link href="/signup" className="rounded bg-orange-600 px-4 py-2 text-white">Sign up</Link>
            <Link href="/login" className="rounded border px-4 py-2">Log in</Link>
          </>
        )}
      </div>
    </main>
  );
}
