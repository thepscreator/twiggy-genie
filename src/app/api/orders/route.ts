import { z } from "zod";
import { withUser } from "@/lib/api";
import { readJson } from "@/lib/http";
import { placeOrder } from "@/lib/orders";

const body = z.object({ confirmationId: z.string().min(1), confirmLargeOrder: z.boolean().default(false) });

export const POST = (req: Request) =>
  withUser(req, async (userId) => {
    const { confirmationId, confirmLargeOrder } = body.parse(await readJson(req));
    return placeOrder(userId, confirmationId, confirmLargeOrder);
  });
