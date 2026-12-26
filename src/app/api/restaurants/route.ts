import { withUser } from "@/lib/api";
import { searchRestaurants, searchSchema } from "@/lib/catalog";

export const GET = (req: Request) =>
  withUser(req, (userId) => {
    // Query strings are text, so convert numbers and booleans before validating.
    const raw = Object.fromEntries(
      [...new URL(req.url).searchParams].map(([k, v]) => [
        k,
        ["maxPrice", "minSpice", "maxSpice", "minRating", "maxEtaMinutes", "limit"].includes(k) ? Number(v)
          : ["vegOnly", "includeClosed"].includes(k) ? v === "true" : v,
      ]),
    );
    return searchRestaurants(userId, searchSchema.parse(raw));
  });
