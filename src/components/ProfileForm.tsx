"use client";

import { useState } from "react";

type Profile = {
  name: string; email: string; address: string; city: string;
  diet: "veg" | "eggetarian" | "jain" | "nonveg"; allergens: string[]; defaultBudget: number;
};

export default function ProfileForm({ initial }: { initial: Profile }) {
  const [status, setStatus] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const res = await fetch("/api/me", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: f.get("name"),
        address: f.get("address"),
        city: f.get("city"),
        diet: f.get("diet"),
        allergens: String(f.get("allergens") ?? "").split(","),
        defaultBudget: Number(f.get("defaultBudget")),
      }),
    });
    const body = await res.json();
    setStatus(res.ok ? "Saved" : body?.error?.message ?? "Could not save");
  }

  async function newToken() {
    const res = await fetch("/api/tokens", { method: "POST" });
    const body = await res.json();
    setToken(res.ok ? body.token : null);
  }

  return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="mb-1 text-2xl font-semibold">Your profile</h1>
      <p className="mb-6 text-sm text-gray-500">{initial.email}</p>
      <form onSubmit={save} className="flex flex-col gap-3">
        <label className="text-sm">Name<input name="name" defaultValue={initial.name} className="mt-1 w-full rounded border p-2" /></label>
        <label className="text-sm">Delivery address<input name="address" defaultValue={initial.address} className="mt-1 w-full rounded border p-2" /></label>
        <label className="text-sm">City<input name="city" defaultValue={initial.city} className="mt-1 w-full rounded border p-2" /></label>
        <label className="text-sm">Diet
          <select name="diet" defaultValue={initial.diet} className="mt-1 w-full rounded border p-2">
            <option value="veg">Vegetarian</option>
            <option value="eggetarian">Eggetarian</option>
            <option value="jain">Jain</option>
            <option value="nonveg">Non-veg</option>
          </select>
        </label>
        <label className="text-sm">Allergens (comma separated)<input name="allergens" defaultValue={initial.allergens.join(", ")} placeholder="peanut, dairy" className="mt-1 w-full rounded border p-2" /></label>
        <label className="text-sm">Default budget (₹)<input name="defaultBudget" type="number" min={50} defaultValue={initial.defaultBudget} className="mt-1 w-full rounded border p-2" /></label>
        <button className="rounded bg-orange-600 p-2 font-medium text-white">Save</button>
        {status && <p className="text-sm">{status}</p>}
      </form>

      <section className="mt-10 rounded border p-4">
        <h2 className="font-medium">Connect an AI assistant</h2>
        <p className="mt-1 text-sm text-gray-600">Create a token, then add this server to Claude Desktop, Cursor or MCP Inspector with the header <code>Authorization: Bearer &lt;token&gt;</code>.</p>
        <button onClick={newToken} className="mt-3 rounded border px-3 py-1 text-sm">Create MCP token</button>
        {token && <p className="mt-2 break-all rounded bg-gray-100 p-2 font-mono text-xs">{token}<br /><span className="font-sans text-gray-500">Shown once. Copy it now.</span></p>}
      </section>
    </main>
  );
}
