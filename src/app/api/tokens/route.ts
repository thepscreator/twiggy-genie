import { issueApiToken, sessionUserId } from "@/lib/auth";
import { error, json } from "@/lib/http";

// Logged-in web users create a bearer token here to connect Claude Desktop, Cursor
// or MCP Inspector to /mcp. Only a session cookie may mint tokens.
export async function POST() {
  const userId = await sessionUserId();
  if (!userId) return error(401, "unauthenticated", "Log in first");
  const token = await issueApiToken(userId, "mcp");
  return json({ token }, 201);
}
