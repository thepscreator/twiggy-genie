import { createUIMessageStreamResponse, toUIMessageStream, type UIMessage } from "ai";
import { sessionUserId } from "@/lib/auth";
import { runGenie } from "@/lib/genie";
import { error, readJson } from "@/lib/http";

export const maxDuration = 60;

export async function POST(req: Request) {
  const userId = await sessionUserId();
  if (!userId) return error(401, "unauthorized", "Log in to chat");
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    // The Google provider reads this name; we keep GEMINI_API_KEY in .env.
    if (!process.env.GEMINI_API_KEY) return error(503, "no_model", "GEMINI_API_KEY is not set");
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = process.env.GEMINI_API_KEY;
  }
  const body = (await readJson(req)) as { messages?: UIMessage[] } | undefined;
  if (!body?.messages?.length) return error(400, "invalid_input", "messages is required");

  const result = await runGenie(userId, body.messages.slice(-30));
  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      onError: () => "Genie could not reach its model. Please try again.",
    }),
  });
}
