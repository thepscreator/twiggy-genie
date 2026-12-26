// Restaurant search and menus. Restaurant and dish descriptions are never returned:
// they are untrusted text that may hold instructions aimed at an AI agent.
import type { Dish } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./db";
import { etaMinutes, isOpenNow } from "./delivery";
import { AppError } from "./errors";
import { dishViolation } from "./guardrails";

export const searchSchema = z.object({
  query: z.string().trim().max(80).optional().describe("Part of a dish or restaurant name, e.g. biryani. Not a description like spicy or lunch"),
  cuisine: z.string().trim().max(40).optional()
    .describe("Biryani, Chinese, Desserts, Healthy, North Indian, Seafood, South Indian or Street Food"),
  vegOnly: z.boolean().optional().describe("Only vegetarian dishes"),
  maxPrice: z.number().int().positive().optional().describe("Max price per dish, rupees"),
  minRating: z.number().min(0).max(5).optional(),
  minSpice: z.number().int().min(0).max(5).optional().describe("Spicy food: use 3 or more"),
  maxSpice: z.number().int().min(0).max(5).optional().describe("Mild food: use 2 or less"),
  maxEtaMinutes: z.number().int().positive().optional(),
  includeClosed: z.boolean().optional(),
  limit: z.number().int().min(1).max(20).default(8),
});
export type SearchInput = z.input<typeof searchSchema>;

export async function requireUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError("unauthorized", "Unknown user", 401);
  return user;
}

export const publicDish = (d: Dish) => ({
  dishId: d.id, name: d.name, price: d.price, isVeg: d.isVeg, isJain: d.isJain,
  spiceLevel: d.spiceLevel, allergens: d.allergens, prepTimeMin: d.prepTimeMin, rating: d.rating,
});

export async function searchRestaurants(userId: string, input: SearchInput) {
  const f = searchSchema.parse(input);
  const user = await requireUser(userId);
  const restaurants = await prisma.restaurant.findMany({
    where: user.city ? { city: { equals: user.city, mode: "insensitive" } } : {},
    include: { dishes: { where: { isAvailable: true } } },
  });

  // Tell an agent why, so it does not keep searching with other words.
  if (!restaurants.length) {
    throw new AppError("city_not_covered", `Twiggy has no restaurants in ${user.city} yet.`, 404);
  }

  const q = f.query?.toLowerCase();
  const cuisine = f.cuisine?.toLowerCase();

  const results = restaurants.flatMap((r) => {
    const open = isOpenNow(r);
    if (!open && !f.includeClosed) return [];
    if (f.minRating !== undefined && r.rating < f.minRating) return [];
    if (cuisine && !r.cuisines.includes(cuisine) && !r.dishes.some((d) => d.cuisine === cuisine)) return [];

    // Only dishes this user can safely eat count towards a match.
    let dishes = r.dishes.filter((d) => !dishViolation(d, user));
    if (f.vegOnly) dishes = dishes.filter((d) => d.isVeg && !d.hasEgg);
    if (f.maxEtaMinutes !== undefined) {
      dishes = dishes.filter((d) => etaMinutes(d.prepTimeMin, r, user) <= f.maxEtaMinutes!);
    }
    if (f.maxPrice !== undefined) dishes = dishes.filter((d) => d.price <= f.maxPrice!);
    if (f.minSpice !== undefined) dishes = dishes.filter((d) => d.spiceLevel >= f.minSpice!);
    if (f.maxSpice !== undefined) dishes = dishes.filter((d) => d.spiceLevel <= f.maxSpice!);
    if (q && !r.name.toLowerCase().includes(q)) dishes = dishes.filter((d) => d.name.toLowerCase().includes(q));
    if (!dishes.length) return [];

    const top = dishes.sort((a, b) => b.rating - a.rating).slice(0, 3);
    return [{
      restaurantId: r.id, name: r.name, cuisines: r.cuisines, area: r.area, rating: r.rating,
      isOpen: open, etaMinutes: etaMinutes(Math.max(...top.map((d) => d.prepTimeMin)), r, user),
      matchingDishes: top.map(publicDish),
    }];
  });

  return results.sort((a, b) => b.rating - a.rating || a.etaMinutes - b.etaMinutes).slice(0, f.limit);
}

export async function getMenu(userId: string, restaurantId: string) {
  const user = await requireUser(userId);
  const r = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: { dishes: { where: { isAvailable: true }, orderBy: { name: "asc" } } },
  });
  if (!r) throw new AppError("not_found", "No such restaurant", 404);
  const safe = r.dishes.filter((d) => !dishViolation(d, user));
  return {
    restaurantId: r.id, name: r.name, isOpen: isOpenNow(r), rating: r.rating,
    dishes: safe.map(publicDish),
    hiddenForYourDietOrAllergies: r.dishes.length - safe.length,
  };
}
