// A failure the caller can act on. REST, MCP and Genie all show `code` and `message`.
export class AppError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}
