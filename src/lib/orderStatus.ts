// Order simulator: the status is computed from how long ago the order was placed.
// Nothing runs in the background, so it works on serverless hosting.
import type { OrderStatus } from "@prisma/client";

// SIM_SPEED=10 means a 30 minute order is delivered in 3 real minutes.
const speed = () => Number(process.env.SIM_SPEED) || 10;

export function orderStatus(
  o: { placedAt: Date; etaMinutes: number; cancelledAt: Date | null },
  now = new Date(),
): OrderStatus {
  if (o.cancelledAt) return "CANCELLED";
  const done = ((now.getTime() - o.placedAt.getTime()) / 60000) * speed() / o.etaMinutes;
  if (done >= 1) return "DELIVERED";
  if (done >= 0.6) return "OUT_FOR_DELIVERY";
  if (done >= 0.2) return "PREPARING";
  if (done >= 0.1) return "ACCEPTED";
  return "PLACED";
}

// Once the kitchen starts cooking it is too late to cancel.
export const canCancel = (s: OrderStatus) => s === "PLACED" || s === "ACCEPTED";
