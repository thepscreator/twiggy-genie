import { prisma } from "@/lib/db";
import { hashPassword, startSession } from "@/lib/auth";
import { signupSchema, publicProfile } from "@/lib/profile";
import { error, json, readJson, zodError } from "@/lib/http";

export async function POST(req: Request) {
  const parsed = signupSchema.safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  const { email, password, name } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return error(409, "email_taken", "An account with this email already exists");

  const user = await prisma.user.create({
    data: { email, name, passwordHash: await hashPassword(password) },
  });
  await startSession(user.id);
  return json({ user: publicProfile(user) }, 201);
}
