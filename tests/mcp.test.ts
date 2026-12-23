// Drives the tools through a real MCP client. Local database only.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { createMcpServer } from "../src/lib/mcp";

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");

describe.skipIf(!local)("MCP tools", () => {
  const client = new Client({ name: "test", version: "1" });

  async function cleanup() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@mcp.local" } } });
    await prisma.restaurant.deleteMany({ where: { city: "Mcpville" } });
  }

  beforeAll(async () => {
    await cleanup();
    const user = await prisma.user.create({ data: { email: "a@mcp.local", name: "A", city: "Mcpville", diet: "VEG" } });
    await prisma.restaurant.create({
      data: {
        id: "m_r", name: "R", city: "Mcpville", lat: 1, lng: 1,
        dishes: { create: { id: "m_d", name: "Dosa", price: 90, isVeg: true } },
      },
    });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await createMcpServer(user.id).connect(b);
    await client.connect(a);
  });
  afterAll(async () => { await cleanup(); await prisma.$disconnect(); });

  // Returns the tool's data, or its error text.
  async function call(name: string, args: Record<string, unknown> = {}) {
    const r = await client.callTool({ name, arguments: args });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (r.isError ? (r.content as { text: string }[])[0].text : r.structuredContent) as any;
  }

  it("lists exactly the 8 contract tools, all with schemas", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "add_to_cart", "cancel_order", "get_menu", "place_order",
      "preview_order", "search_restaurants", "track_order", "view_cart",
    ]);
    expect(tools.every((t) => t.inputSchema && t.outputSchema)).toBe(true);
  });

  it("orders end to end; the client validates every output against its schema", async () => {
    await client.listTools(); // the client needs the schemas cached to validate
    expect((await call("search_restaurants")).restaurants).toHaveLength(1);
    expect((await call("get_menu", { restaurantId: "m_r" })).dishes).toHaveLength(1);
    expect(await call("place_order", { confirmationId: "nope" })).toMatch("invalid_confirmation");
    expect((await call("add_to_cart", { dishId: "m_d", quantity: 2 })).total).toBe(180);
    expect((await call("view_cart")).items).toHaveLength(1);
    const { confirmationId } = await call("preview_order");
    const placed = await call("place_order", { confirmationId });
    expect(placed.status).toBe("PLACED");
    expect((await call("track_order")).orderId).toBe(placed.orderId);
    expect((await call("cancel_order", { orderId: placed.orderId })).status).toBe("CANCELLED");
  });
});
