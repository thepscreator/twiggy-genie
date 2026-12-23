// Shared wrapper for the REST routes: identify the caller, turn errors into JSON.
import { ZodError } from "zod";
import { requireUserId } from "./auth";
import { AppError } from "./errors";
import { error, json, zodError } from "./http";

export async function withUser(req: Request, fn: (userId: string) => Promise<unknown>) {
  try {
    const userId = await requireUserId(req);
    if (!userId) return error(401, "unauthorized", "Log in or send a bearer token");
    return json(await fn(userId));
  } catch (e) {
    if (e instanceof AppError) return error(e.status, e.code, e.message);
    if (e instanceof ZodError) return zodError(e);
    console.error(e);
    return error(500, "server_error", "Something went wrong");
  }
}
