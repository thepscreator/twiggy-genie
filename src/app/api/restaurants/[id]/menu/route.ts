import { withUser } from "@/lib/api";
import { getMenu } from "@/lib/catalog";

export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  withUser(req, async (userId) => getMenu(userId, (await params).id));
