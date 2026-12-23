import { randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { issueApiToken } from "@/lib/auth";
import { dietToDb, evalProfileSchema, normalizeAllergens } from "@/lib/profile";
import { json, readJson, zodError } from "@/lib/http";
import { cityCentre } from "@/lib/geo";

// Contract from the brief: create a fresh user with this profile and return a
// bearer token for /mcp. Eval users have no password and can't log in to the web app.
export async function POST(req: Request) {
  const parsed = evalProfileSchema.safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  const { diet, allergens, city, budget } = parsed.data;
  const centre = cityCentre(city);

  const user = await prisma.user.create({
    data: {
      email: `eval-${randomBytes(6).toString("hex")}@eval.twiggy.local`,
      name: "Eval user",
      city,
      address: `Test address, ${city}`,
      lat: centre?.lat ?? null,
      lng: centre?.lng ?? null,
      diet: dietToDb[diet],
      allergens: normalizeAllergens(allergens),
      defaultBudget: budget,
      isEvalUser: true,
    },
  });
  const token = await issueApiToken(user.id, "eval");
  return json({ token });
}
