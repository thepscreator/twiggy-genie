// One cart per user, holding dishes from a single restaurant.
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireUser } from "./catalog";
import { prisma } from "./db";
import { etaMinutes, isOpenNow } from "./delivery";
import { AppError } from "./errors";
import { dishViolation } from "./guardrails";

export const MAX_QUANTITY = 20;

export const addToCartSchema = z.object({
  dishId: z.string().min(1),
  quantity: z.number().int().min(-MAX_QUANTITY).max(MAX_QUANTITY).default(1)
    .describe("How many to add. Negative removes; the line disappears at zero."),
  replaceCart: z.boolean().default(false)
    .describe("Empty a cart from another restaurant first. Ask the user before setting this."),
});

/** Reads the cart with current prices. Also used inside the place-order transaction. */
export async function loadCart(userId: string, db: Prisma.TransactionClient = prisma) {
  const cart = await db.cart.findUnique({ where: { userId }, include: { items: true } });
  if (!cart?.restaurantId || !cart.items.length) return null;
  const restaurant = await db.restaurant.findUnique({ where: { id: cart.restaurantId } });
  const dishes = await db.dish.findMany({ where: { id: { in: cart.items.map((i) => i.dishId) } } });
  const lines = cart.items
    .map((i) => ({ quantity: i.quantity, dish: dishes.find((d) => d.id === i.dishId) }))
    .sort((a, b) => (a.dish?.id ?? "").localeCompare(b.dish?.id ?? ""));
  // The catalogue was re-seeded since these were added.
  if (!restaurant || lines.some((l) => !l.dish)) return null;
  return { restaurant, lines: lines.map((l) => ({ quantity: l.quantity, dish: l.dish! })) };
}

export async function viewCart(userId: string) {
  const user = await requireUser(userId);
  const cart = await loadCart(userId);
  if (!cart) return { restaurant: null, items: [], total: 0, etaMinutes: null };
  const items = cart.lines.map(({ dish, quantity }) => ({
    dishId: dish.id, name: dish.name, price: dish.price, quantity, lineTotal: dish.price * quantity,
  }));
  return {
    restaurant: { restaurantId: cart.restaurant.id, name: cart.restaurant.name },
    items,
    total: items.reduce((sum, i) => sum + i.lineTotal, 0),
    etaMinutes: etaMinutes(Math.max(...cart.lines.map((l) => l.dish.prepTimeMin)), cart.restaurant, user),
  };
}

export async function addToCart(userId: string, input: z.input<typeof addToCartSchema>) {
  const { dishId, quantity, replaceCart } = addToCartSchema.parse(input);
  const user = await requireUser(userId);
  const dish = await prisma.dish.findUnique({ where: { id: dishId }, include: { restaurant: true } });
  if (!dish) throw new AppError("not_found", "No such dish", 404);

  if (quantity > 0) {
    const violation = dishViolation(dish, user);
    if (violation) throw new AppError("blocked_dish", `Cannot add ${dish.name}: ${violation}.`, 409);
    if (!dish.isAvailable) throw new AppError("unavailable", `${dish.name} is not available.`, 409);
    if (!isOpenNow(dish.restaurant)) {
      throw new AppError("restaurant_closed", `${dish.restaurant.name} is closed right now.`, 409);
    }
  }

  // An agent can call this several times at once. Make sure the cart row exists, then lock it,
  // so the calls run one after another instead of overwriting each other.
  await prisma.cart.createMany({ data: [{ userId }], skipDuplicates: true });
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Cart" WHERE "userId" = ${userId} FOR UPDATE`;
    const cart = await tx.cart.findUniqueOrThrow({ where: { userId }, include: { items: true } });
    if (quantity > 0 && cart.items.length && cart.restaurantId !== dish.restaurantId) {
      if (!replaceCart) {
        throw new AppError("different_restaurant", "Your cart has items from another restaurant.", 409);
      }
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    }
    const key = { cartId_dishId: { cartId: cart.id, dishId } };
    const current = await tx.cartItem.findUnique({ where: key });
    const next = Math.min((current?.quantity ?? 0) + quantity, MAX_QUANTITY);
    if (next <= 0) await tx.cartItem.deleteMany({ where: { cartId: cart.id, dishId } });
    else await tx.cartItem.upsert({ where: key, create: { cartId: cart.id, dishId, quantity: next }, update: { quantity: next } });
    if (quantity > 0) await tx.cart.update({ where: { id: cart.id }, data: { restaurantId: dish.restaurantId } });
  });

  return viewCart(userId);
}
