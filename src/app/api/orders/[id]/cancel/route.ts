import { withUser } from "@/lib/api";
import { cancelOrder } from "@/lib/orders";

export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  withUser(req, async (userId) => cancelOrder(userId, (await params).id));
