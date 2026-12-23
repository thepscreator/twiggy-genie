import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./db";

const SESSION_COOKIE = "twiggy_session";
const SESSION_DAYS = 7;

function secretKey() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ chars)");
  return new TextEncoder().encode(s);
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

// ---- Web sessions (httpOnly cookie holding a signed JWT) ----

export async function startSession(userId: string) {
  const jwt = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, jwt, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 3600,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function sessionUserId(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

// ---- API / MCP bearer tokens (random, only the hash is stored) ----

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function issueApiToken(userId: string, label = "default") {
  const token = `twg_${randomBytes(24).toString("base64url")}`;
  await prisma.apiToken.create({ data: { userId, tokenHash: sha256(token), label } });
  return token; // shown once; never stored in plain text
}

export async function userIdFromBearer(header: string | null): Promise<string | null> {
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const row = await prisma.apiToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row) return null;
  // Best effort, don't block the request on it.
  prisma.apiToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
  return row.userId;
}

// Either a web session or a bearer token identifies the caller.
export async function requireUserId(req: Request): Promise<string | null> {
  return (await userIdFromBearer(req.headers.get("authorization"))) ?? (await sessionUserId());
}
