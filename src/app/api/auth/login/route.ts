import { prisma } from "@/lib/db";
import { startSession, verifyPassword } from "@/lib/auth";
import { loginSchema, publicProfile } from "@/lib/profile";
import { error, json, readJson, zodError } from "@/lib/http";

export async function POST(req: Request) {
  const parsed = loginSchema.safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  // Same message for unknown email and wrong password, so emails can't be probed.
  if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    return error(401, "bad_credentials", "Email or password is incorrect");
  }
  await startSession(user.id);
  return json({ user: publicProfile(user) });
}
