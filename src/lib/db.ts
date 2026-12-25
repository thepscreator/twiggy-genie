import { PrismaClient } from "@prisma/client";

// Reuse one client across hot reloads in dev and across warm serverless invocations.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ??
  // Vercel's Supabase link names the pooled address POSTGRES_PRISMA_URL.
  new PrismaClient({ datasourceUrl: process.env.DATABASE_URL ?? process.env.POSTGRES_PRISMA_URL });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
