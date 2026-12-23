import { withUser } from "@/lib/api";
import { previewOrder } from "@/lib/orders";

export const POST = (req: Request) => withUser(req, previewOrder);
