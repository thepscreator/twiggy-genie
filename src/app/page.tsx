import Link from "next/link";
import { sessionUserId } from "@/lib/auth";

export default async function Home() {
  const userId = await sessionUserId();
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-3xl font-semibold">Twiggy Genie</h1>
      <p className="mt-2 text-gray-600">Order food by chatting. The Genie chat arrives on day 4 of the build.</p>
      <div className="mt-6 flex gap-3">
        {userId ? (
          <Link href="/profile" className="rounded bg-orange-600 px-4 py-2 text-white">Your profile</Link>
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
