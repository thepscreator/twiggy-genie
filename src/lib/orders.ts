// preview_order -> place_order -> track_order / cancel_order.
// place_order only works with a confirmation id from preview_order that is unexpired,
// unused, and still matches the cart. That is the guarantee the user saw what they pay for.
import { createHash } from "crypto";
import type { Order, User } from "@prisma/client";
import { loadCart } from "./cart";
import { requireUser } from "./catalog";
import { prisma } from "./db";
import { etaMinutes, isOpenNow } from "./delivery";
import { AppError } from "./errors";
import { dishViolation, HIGH_VALUE_LIMIT } from "./guardrails";
import { canCancel, orderStatus } from "./orderStatus";

export const CONFIRMATION_MINUTES = 5;

type Cart = NonNullable<Awaited<ReturnType<typeof loadCart>>>;

/** Validates the cart against the user's rules and returns what would be ordered. */
function quote(cart: Cart | null, user: User) {
  if (!cart) throw new AppError("empty_cart", "Your cart is empty.", 409);
  if (!isOpenNow(cart.restaurant)) {
    throw new AppError("restaurant_closed", `${cart.restaurant.name} is closed right now.`, 409);
  }
  // Checked again here because the profile may have changed since the dish was added.
  for (const { dish } of cart.lines) {
    const violation = dishViolation(dish, user) ?? (dish.isAvailable ? null : "no longer available");
    if (violation) throw new AppError("blocked_dish", `Remove ${dish.name}: ${violation}.`, 409);
  }
  const items = cart.lines.map(({ dish, quantity }) => ({
    dishId: dish.id, name: dish.name, price: dish.price, quantity,
  }));
  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const address = user.address || user.city;
  const cartHash = createHash("sha256")
    .update(JSON.stringify([cart.restaurant.id, items, address]))
    .digest("hex");
  const eta = etaMinutes(Math.max(...cart.lines.map((l) => l.dish.prepTimeMin)), cart.restaurant, user);
  return { items, total, address, cartHash, eta };
}

export async function previewOrder(userId: string) {
  const user = await requireUser(userId);
  const cart = await loadCart(userId);
  const q = quote(cart, user);
  const summary = {
    restaurant: cart!.restaurant.name, items: q.items, total: q.total, etaMinutes: q.eta, address: q.address,
  };
  const confirmation = await prisma.orderConfirmation.create({
    data: {
      userId, cartHash: q.cartHash, total: q.total, snapshot: summary,
      expiresAt: new Date(Date.now() + CONFIRMATION_MINUTES * 60000),
    },
  });
  return {
    confirmationId: confirmation.id,
    expiresAt: confirmation.expiresAt.toISOString(),
    ...summary,
    overBudget: q.total > user.defaultBudget,
    budget: user.defaultBudget,
    needsLargeOrderConfirmation: q.total > HIGH_VALUE_LIMIT,
  };
}

export async function placeOrder(userId: string, confirmationId: string, confirmLargeOrder = false) {
  const user = await requireUser(userId);
  // One transaction: if any check fails, the confirmation is not used up.
  const order = await prisma.$transaction(async (tx) => {
    // Marking it used is one atomic update, so two parallel calls cannot both succeed.
    const claimed = await tx.orderConfirmation.updateMany({
      where: { id: confirmationId, userId, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) {
      throw new AppError("invalid_confirmation", "Confirmation id is unknown, expired or already used. Call preview_order again.", 409);
    }
    const confirmation = await tx.orderConfirmation.findUniqueOrThrow({ where: { id: confirmationId } });
    const cart = await loadCart(userId, tx);
    const q = quote(cart, user);
    if (q.cartHash !== confirmation.cartHash) {
      throw new AppError("cart_changed", "The cart changed after the preview. Call preview_order again.", 409);
    }
    if (q.total > HIGH_VALUE_LIMIT && !confirmLargeOrder) {
      throw new AppError("large_order", `Total is Rs ${q.total}, above Rs ${HIGH_VALUE_LIMIT}. Ask the user again, then set confirmLargeOrder.`, 409);
    }
    const created = await tx.order.create({
      data: {
        userId, restaurantId: cart!.restaurant.id, confirmationId, items: q.items,
        total: q.total, etaMinutes: q.eta, address: q.address,
      },
    });
    await tx.cartItem.deleteMany({ where: { cart: { userId } } });
    await tx.cart.update({ where: { userId }, data: { restaurantId: null } });
    return created;
  });
  return publicOrder(order);
}

function publicOrder(o: Order) {
  return {
    orderId: o.id, status: orderStatus(o), items: o.items, total: o.total,
    etaMinutes: o.etaMinutes, address: o.address, placedAt: o.placedAt.toISOString(),
  };
}

async function findOrder(userId: string, orderId?: string) {
  // Filtering by userId means nobody can read another user's order.
  const order = await prisma.order.findFirst({
    where: { userId, ...(orderId ? { id: orderId } : {}) },
    orderBy: { placedAt: "desc" },
  });
  if (!order) throw new AppError("not_found", "No such order", 404);
  return order;
}

/** With no id, tracks the latest order. */
export const trackOrder = async (userId: string, orderId?: string) =>
  publicOrder(await findOrder(userId, orderId));

export async function cancelOrder(userId: string, orderId: string) {
  const order = await findOrder(userId, orderId);
  const status = orderStatus(order);
  if (!canCancel(status)) throw new AppError("cannot_cancel", `Too late to cancel: order is ${status}.`, 409);
  return publicOrder(await prisma.order.update({ where: { id: order.id }, data: { cancelledAt: new Date() } }));
}
