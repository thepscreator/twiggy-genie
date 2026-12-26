// Safety rules enforced in code, so no prompt or restaurant text can talk the system out of them.
import type { Diet } from "@prisma/client";

export const HIGH_VALUE_LIMIT = 2000; // rupees; above this the user must confirm a second time

type DishFacts = {
  name: string; description: string; isVeg: boolean; hasEgg: boolean; isJain: boolean; allergens: string[];
};

// Different spellings of the same allergen.
const ALIASES: Record<string, string[]> = {
  milk: ["dairy"], lactose: ["dairy"], wheat: ["gluten"], peanuts: ["peanut"], groundnut: ["peanut"],
  eggs: ["egg"], soya: ["soy"],
  seafood: ["shellfish"], prawn: ["shellfish"], shrimp: ["shellfish"], crab: ["shellfish"],
  nut: ["peanut", "tree nut", "cashew", "almond", "walnut", "pistachio"],
  nuts: ["peanut", "tree nut", "cashew", "almond", "walnut", "pistachio", "nut"],
  "tree nut": ["cashew", "almond", "walnut", "pistachio", "nut"],
};

const expand = (a: string) => {
  const key = a.trim().toLowerCase().replace(/[_-]+/g, " "); // "tree_nut" = "tree nut"
  const one = key.replace(/s$/, "");
  return [key, one, ...(ALIASES[key] ?? ALIASES[one] ?? [])];
};

const MEAT = /\b(chicken|mutton|lamb|fish|prawn|shrimp|crab|beef|pork|bacon|ham|meat|keema|pepperoni|salami)\b/i;

/** Why this user must not be given this dish, or null if it is safe. */
export function dishViolation(dish: DishFacts, user: { diet: Diet; allergens: string[] }): string | null {
  const inDish = new Set(dish.allergens.flatMap(expand));
  if (dish.hasEgg) inDish.add("egg");
  const hit = user.allergens.find((a) => expand(a).some((x) => inDish.has(x)));
  if (hit) return `contains your allergen: ${hit}`;

  if (user.diet === "VEG" && (!dish.isVeg || dish.hasEgg)) return "not vegetarian";
  if (user.diet === "JAIN" && (!dish.isJain || !dish.isVeg || dish.hasEgg)) return "not Jain-friendly";
  if (user.diet === "EGGETARIAN" && !dish.isVeg) {
    const eggOnly = dish.hasEgg && !MEAT.test(`${dish.name} ${dish.description}`);
    if (!eggOnly) return "contains meat";
  }
  return null;
}
