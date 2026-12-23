// MCP over Streamable HTTP. Stateless: each request gets its own server bound to the
// token's user, which suits serverless hosting and cannot mix up two users.
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { userIdFromBearer } from "@/lib/auth";
import { createMcpServer } from "@/lib/mcp";

export async function POST(req: Request) {
  const userId = await userIdFromBearer(req.headers.get("authorization"));
  if (!userId) {
    return Response.json(
      { jsonrpc: "2.0", error: { code: -32001, message: "Send a valid bearer token" }, id: null },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    );
  }
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await createMcpServer(userId).connect(transport);
  return transport.handleRequest(req);
}

// No sessions, so there is no server stream to open or close.
const notAllowed = () => new Response(null, { status: 405, headers: { Allow: "POST" } });
export const GET = notAllowed;
export const DELETE = notAllowed;
