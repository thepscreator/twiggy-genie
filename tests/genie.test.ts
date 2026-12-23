// The confirmation gate, then the whole agent loop with a scripted model (no API key needed).
import { simulateReadableStream, type UIMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addToCart } from "../src/lib/cart";
import { checkPlaceOrder, isYes } from "../src/lib/confirmGate";
import { prisma } from "../src/lib/db";
import { runGenie } from "../src/lib/genie";
import { previewOrder } from "../src/lib/orders";

describe("confirmation gate", () => {
  const before = { createdAt: new Date(1000), total: 100 };
  const base = { lastUserText: "yes", preview: before, turnStartedAt: new Date(2000), askedAboutLargeOrder: false };

  it("reads yes, and not yes-with-changes", () => {
    expect(["yes", "Yes, place the order", "haan", "ok go"].every(isYes)).toBe(true);
    expect(["no", "yes but add a coke", "don't", "what's in it?", "okay wait"].some(isYes)).toBe(false);
  });
  it("needs a preview the user has already seen", () => {
    expect(checkPlaceOrder(base).allowed).toBe(true);
    expect(checkPlaceOrder({ ...base, preview: { ...before, createdAt: new Date(3000) } }).allowed).toBe(false);
    expect(checkPlaceOrder({ ...base, lastUserText: "order me a dosa" }).allowed).toBe(false);
    expect(checkPlaceOrder({ ...base, preview: null }).allowed).toBe(false);
  });
  it("needs a second yes above Rs 2,000", () => {
    const big = { ...base, preview: { ...before, total: 3000 } };
    expect(checkPlaceOrder(big)).toEqual({ allowed: true, confirmLargeOrder: false });
    expect(checkPlaceOrder({ ...big, askedAboutLargeOrder: true })).toEqual({ allowed: true, confirmLargeOrder: true });
  });
});

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");

describe.skipIf(!local)("Genie agent loop", () => {
  let userId = "";
  async function cleanup() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@genie.local" } } });
    await prisma.restaurant.deleteMany({ where: { city: "Genieville" } });
  }
  beforeAll(async () => {
    await cleanup();
    userId = (await prisma.user.create({ data: { email: "g@genie.local", name: "G", city: "Genieville" } })).id;
    await prisma.restaurant.create({
      data: { id: "g_r", name: "R", city: "Genieville", lat: 1, lng: 1,
        dishes: { create: { id: "g_d", name: "Dosa", price: 90, isVeg: true } } },
    });
    await addToCart(userId, { dishId: "g_d" });
  });
  afterAll(async () => { await cleanup(); await prisma.$disconnect(); });

  // A model that calls place_order, then says something.
  function scripted(confirmationId: string) {
    const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
    let step = 0;
    return new MockLanguageModelV4({
      doStream: async () => ({
        stream: simulateReadableStream({
          chunks: (step++ === 0
            ? [
                { type: "tool-call" as const, toolCallId: "1", toolName: "place_order", input: JSON.stringify({ confirmationId }) },
                { type: "finish" as const, finishReason: { unified: "tool-calls" as const, raw: undefined }, usage },
              ]
            : [{ type: "finish" as const, finishReason: { unified: "stop" as const, raw: undefined }, usage }]) as never,
        }),
      }),
    });
  }
  const say = (text: string): UIMessage[] => [{ id: "1", role: "user", parts: [{ type: "text", text }] }];
  async function run(text: string, confirmationId: string) {
    const result = await runGenie(userId, say(text), scripted(confirmationId));
    await result.consumeStream();
    return JSON.stringify((await result.steps).flatMap((s) => s.toolResults));
  }

  it("refuses to order without a yes, and orders after one", async () => {
    const { confirmationId } = await previewOrder(userId);
    expect(await run("get me a dosa", confirmationId)).toMatch("needs_confirmation");
    expect(await prisma.order.count({ where: { userId } })).toBe(0);
    expect(await run("yes", confirmationId)).toMatch("PLACED");
    expect(await prisma.order.count({ where: { userId } })).toBe(1);
  });
});
