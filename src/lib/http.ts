import { NextResponse } from "next/server";
import { ZodError } from "zod";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const error = (status: number, code: string, message: string) =>
  NextResponse.json({ error: { code, message } }, { status });

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

export const zodError = (e: ZodError) =>
  error(400, "invalid_input", e.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; "));
