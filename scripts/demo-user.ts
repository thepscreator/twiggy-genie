// Creates (or resets) the public demo login listed in the README.
// These credentials are meant to be public. Never use them for a real account.
import { prisma } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth";
import { cityCentre } from "../src/lib/geo";

const EMAIL = "demo@twiggy.test";
const PASSWORD = "twiggy-demo-2026";

async function main() {
  const data = {
    name: "Demo User",
    passwordHash: await hashPassword(PASSWORD),
    address: "MG Road",
    city: "Bengaluru",
    ...cityCentre("Bengaluru"),
    diet: "VEG" as const,
    allergens: ["peanut"],
    defaultBudget: 500,
  };
  await prisma.user.upsert({ where: { email: EMAIL }, create: { email: EMAIL, ...data }, update: data });
  console.log(`Demo account ready: ${EMAIL}`);
}

main().finally(() => prisma.$disconnect());
