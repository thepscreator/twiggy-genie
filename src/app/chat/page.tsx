import { redirect } from "next/navigation";
import Chat from "@/components/Chat";
import { sessionUserId } from "@/lib/auth";

export default async function ChatPage() {
  if (!(await sessionUserId())) redirect("/login");
  return <Chat />;
}
