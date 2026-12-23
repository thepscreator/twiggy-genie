import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { sessionUserId } from "@/lib/auth";
import { publicProfile } from "@/lib/profile";
import ProfileForm from "@/components/ProfileForm";

export default async function ProfilePage() {
  const userId = await sessionUserId();
  if (!userId) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) redirect("/login");
  return <ProfileForm initial={publicProfile(user)} />;
}
