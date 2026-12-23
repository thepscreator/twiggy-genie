import { withUser } from "@/lib/api";
import { trackOrder } from "@/lib/orders";

export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  withUser(req, async (userId) => trackOrder(userId, (await params).id));
