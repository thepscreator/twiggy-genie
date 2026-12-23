import { prisma } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { dietToDb, normalizeAllergens, profileSchema, publicProfile } from "@/lib/profile";
import { error, json, readJson, zodError } from "@/lib/http";

export async function GET(req: Request) {
  const userId = await requireUserId(req);
  if (!userId) return error(401, "unauthenticated", "Log in first");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return error(401, "unauthenticated", "Log in first");
  return json({ user: publicProfile(user) });
}

export async function PUT(req: Request) {
  const userId = await requireUserId(req);
  if (!userId) return error(401, "unauthenticated", "Log in first");
  const parsed = profileSchema.safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  const { diet, allergens, ...rest } = parsed.data;

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      ...rest,
      ...(diet ? { diet: dietToDb[diet] } : {}),
      ...(allergens ? { allergens: normalizeAllergens(allergens) } : {}),
    },
  });
  return json({ user: publicProfile(user) });
}
