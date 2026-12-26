// Called once a day by the Vercel cron in vercel.json. The query counts as database
// activity, so Supabase does not pause the free project while the app is being judged.
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const restaurants = await prisma.restaurant.count();
  return Response.json({ ok: true, restaurants });
}
