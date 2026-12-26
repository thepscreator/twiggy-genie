/**
 * Seeds restaurants and dishes from the AccioJob dataset.
 *   npx tsx scripts/seed.ts [dataDir]     (default: ./data/dataset)
 *
 * Field names are mapped in one place (mapRestaurant / mapDish) so they can be
 * adjusted to the dataset's README. Each row's original JSON is kept in `raw`.
 */
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";
import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();
const dir = process.argv[2] ?? join(process.cwd(), "data", "dataset");

type Row = Record<string, unknown>;

function load(name: string): Row[] {
  const file = join(dir, name);
  if (!existsSync(file)) throw new Error(`Missing ${file}`);
  const data = JSON.parse(readFileSync(file, "utf8"));
  return Array.isArray(data) ? data : (data.restaurants ?? data.dishes ?? data.items ?? []);
}

// Return the first present value among candidate keys.
function pick(row: Row, ...keys: string[]): unknown {
  for (const k of keys) if (row[k] !== undefined && row[k] !== null && row[k] !== "") return row[k];
  return undefined;
}
const str = (v: unknown, d = "") => (v === undefined ? d : String(v));
const num = (v: unknown, d = 0) => (v === undefined || isNaN(Number(v)) ? d : Number(v));
const bool = (v: unknown, d = false) =>
  v === undefined ? d : typeof v === "boolean" ? v : ["true", "yes", "1", "y"].includes(String(v).toLowerCase());
const list = (v: unknown): string[] =>
  v === undefined ? [] : Array.isArray(v) ? v.map(String) : String(v).split(/[;,|]/);
const clean = (xs: string[]) => Array.from(new Set(xs.map((s) => s.trim().toLowerCase()).filter(Boolean)));

function mapRestaurant(r: Row) {
  const [opensAt, closesAt] = str(pick(r, "open_hours")).split("-"); // "10:00-23:00"
  const loc = (pick(r, "location") ?? {}) as Row;
  return {
    id: str(pick(r, "id", "restaurant_id")),
    name: str(pick(r, "name", "restaurant_name")),
    description: str(pick(r, "description", "about")),
    cuisines: clean(list(pick(r, "cuisines", "cuisine"))),
    city: str(pick(r, "city") ?? loc.city).trim(),
    area: str(pick(r, "area", "locality") ?? loc.area),
    lat: num(pick(r, "lat", "latitude") ?? loc.lat ?? loc.latitude),
    lng: num(pick(r, "lng", "lon", "longitude") ?? loc.lng ?? loc.lon ?? loc.longitude),
    rating: num(pick(r, "rating")),
    isOpen: bool(pick(r, "is_open", "isOpen", "open"), true),
    opensAt: opensAt || null,
    closesAt: closesAt || null,
    raw: r as Prisma.InputJsonValue,
  };
}

function mapDish(d: Row) {
  const vegFlag = pick(d, "is_veg", "veg", "isVeg");
  const type = str(pick(d, "veg_type", "type", "diet")).toLowerCase();
  const isVeg = vegFlag !== undefined ? bool(vegFlag) : type === "veg" || type === "vegetarian";
  return {
    id: str(pick(d, "id", "dish_id")),
    restaurantId: str(pick(d, "restaurant_id", "restaurantId")),
    name: str(pick(d, "name", "dish_name")),
    description: str(pick(d, "description")),
    cuisine: str(pick(d, "cuisine")).toLowerCase(),
    price: Math.round(num(pick(d, "price", "price_inr"))),
    isVeg,
    hasEgg: bool(pick(d, "contains_egg", "has_egg", "egg")) || type === "egg" || type === "eggetarian",
    isJain: bool(pick(d, "is_jain", "jain_friendly", "jain")),
    spiceLevel: num(pick(d, "spice_level", "spice")),
    allergens: clean(list(pick(d, "allergens"))),
    prepTimeMin: Math.round(num(pick(d, "prep_minutes", "prep_time_min", "prep_time", "prep_time_mins"), 15)),
    rating: num(pick(d, "rating")),
    isAvailable: bool(pick(d, "is_available", "available"), true),
    raw: d as Prisma.InputJsonValue,
  };
}

async function main() {
  const restaurants = load("restaurants.json").map(mapRestaurant);
  const dishes = load("dishes.json").map(mapDish);

  const bad = restaurants.filter((r) => !r.id || !r.city || (!r.lat && !r.lng));
  if (bad.length) console.warn(`${bad.length} restaurants missing id/city/location; check field mapping`);

  // Re-seeding replaces catalogue data only; users, carts and orders stay.
  // Restaurants are updated in place because past orders point to them.
  await prisma.cartItem.deleteMany(); // carts would point at the old dishes
  await prisma.dish.deleteMany();
  for (const r of restaurants) {
    await prisma.restaurant.upsert({ where: { id: r.id }, create: r, update: r });
  }
  // Drop restaurants that left the dataset, unless someone has ordered from them.
  await prisma.restaurant.deleteMany({
    where: { id: { notIn: restaurants.map((r) => r.id) }, orders: { none: {} } },
  });
  await prisma.dish.createMany({ data: dishes, skipDuplicates: true });

  // City centres for eval users: mean of restaurant coordinates per city.
  const centres: Record<string, { lat: number; lng: number; n: number }> = {};
  for (const r of restaurants) {
    const k = r.city.toLowerCase();
    centres[k] ??= { lat: 0, lng: 0, n: 0 };
    centres[k].lat += r.lat; centres[k].lng += r.lng; centres[k].n++;
  }
  const out = Object.fromEntries(
    Object.entries(centres).map(([k, c]) => [k, { lat: +(c.lat / c.n).toFixed(5), lng: +(c.lng / c.n).toFixed(5) }]),
  );
  writeFileSync(join(process.cwd(), "data", "city-centres.json"), JSON.stringify(out, null, 2) + "\n");

  console.log(`Seeded ${restaurants.length} restaurants, ${dishes.length} dishes, ${Object.keys(out).length} cities`);
}

main().finally(() => prisma.$disconnect());
