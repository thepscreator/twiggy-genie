"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolName, isToolUIPart } from "ai";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";

type Cart = {
  restaurant: { name: string } | null;
  items: { dishId: string; name: string; quantity: number; lineTotal: number }[];
  total: number;
  etaMinutes: number | null;
};

const LABELS: Record<string, string> = {
  search_restaurants: "Searching restaurants", get_menu: "Reading the menu", add_to_cart: "Updating the cart",
  view_cart: "Checking the cart", preview_order: "Preparing the order summary", place_order: "Placing the order",
  track_order: "Tracking the order", cancel_order: "Cancelling the order",
};

export default function Chat() {
  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });
  const [input, setInput] = useState("");
  const [cart, setCart] = useState<Cart | null>(null);
  const busy = status === "submitted" || status === "streaming";

  const loadCart = useCallback(async () => {
    const res = await fetch("/api/cart");
    if (res.ok) setCart(await res.json());
  }, []);

  // Refresh the cart panel on load and each time a tool finishes.
  const finishedTools = messages
    .flatMap((m) => m.parts)
    .filter((p) => isToolUIPart(p) && p.state.startsWith("output")).length;
  useEffect(() => { loadCart(); }, [loadCart, finishedTools]);

  function send(text: string) {
    if (!text.trim() || busy) return;
    sendMessage({ text });
    setInput("");
  }

  // Offer a confirm button when the last reply showed a preview.
  const last = messages.at(-1);
  const awaitingYes =
    !busy && last?.role === "assistant" &&
    last.parts.some((p) => isToolUIPart(p) && getToolName(p) === "preview_order" && p.state === "output-available");

  return (
    <main className="mx-auto flex h-dvh max-w-5xl flex-col gap-4 p-4 md:flex-row">
      <section className="flex min-h-0 flex-1 flex-col">
        <header className="mb-2 flex items-center justify-between">
          <h1 className="text-xl font-semibold">Twiggy Genie</h1>
          <Link href="/profile" className="text-sm underline">Profile</Link>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto">
          {!messages.length && <p className="text-gray-500">Try: “Something spicy and vegetarian under Rs 300”.</p>}
          {messages.map((m) => (
            <div key={m.id} className={m.role === "user" ? "text-right" : ""}>
              {m.parts.map((part, i) => {
                if (part.type === "text") {
                  return (
                    <div key={i} className={`inline-block rounded-lg px-3 py-2 text-left ${m.role === "user" ? "bg-orange-600 text-white" : "bg-gray-100 text-gray-900"}`}>
                      <ReactMarkdown>{part.text}</ReactMarkdown>
                    </div>
                  );
                }
                if (!isToolUIPart(part)) return null;
                const name = getToolName(part);
                const output = part.state === "output-available" ? (part.output as { isError?: boolean; content?: { text?: string }[] }) : null;
                const failed = part.state === "output-error" || output?.isError;
                return (
                  <details key={i} className="my-1 text-sm text-gray-500">
                    <summary>
                      {failed ? "⚠️" : output ? "✓" : "…"} {LABELS[name] ?? name}
                      {output?.isError && `: ${output.content?.[0]?.text}`}
                    </summary>
                    <pre className="max-h-40 overflow-auto whitespace-pre-wrap text-xs">
                      {JSON.stringify({ tool: name, input: part.input, output: output?.content?.[0]?.text }, null, 2)}
                    </pre>
                  </details>
                );
              })}
            </div>
          ))}
          {status === "submitted" && <p className="text-sm text-gray-500">Genie is thinking…</p>}
          {error && <p className="text-sm text-red-600">Something went wrong. Please try again.</p>}
        </div>

        {awaitingYes && (
          <button onClick={() => send("Yes, place the order")} className="mb-2 rounded bg-green-700 p-2 font-medium text-white">
            Yes, place the order
          </button>
        )}
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="What would you like to eat?" aria-label="Message" className="flex-1 rounded border p-2" />
          <button disabled={busy} className="rounded bg-orange-600 px-4 text-white disabled:opacity-50">Send</button>
        </form>
      </section>

      <aside className="shrink-0 rounded-lg border p-3 md:w-72">
        <h2 className="font-semibold">Your cart</h2>
        {cart?.items.length ? (
          <>
            <p className="text-sm text-gray-500">{cart.restaurant?.name} · about {cart.etaMinutes} min</p>
            <ul className="my-2 space-y-1 text-sm">
              {cart.items.map((i) => (
                <li key={i.dishId} className="flex justify-between gap-2">
                  <span>{i.quantity} × {i.name}</span><span>Rs {i.lineTotal}</span>
                </li>
              ))}
            </ul>
            <p className="flex justify-between border-t pt-2 font-medium"><span>Total</span><span>Rs {cart.total}</span></p>
          </>
        ) : (
          <p className="text-sm text-gray-500">Empty</p>
        )}
      </aside>
    </main>
  );
}
