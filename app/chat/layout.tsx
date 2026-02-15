import { ChatRouteShell } from "@/components/chat-route-shell";
import { getOrCreateUserFromClerk } from "@/lib/server/auth-user";
import { getChatRouteData } from "@/lib/server/chat-route-data";
import { redirect } from "next/navigation";

type ChatLayoutProps = {
  children: React.ReactNode;
};

export default async function ChatLayout({ children }: ChatLayoutProps) {
  const appUser = await getOrCreateUserFromClerk();
  if (!appUser) {
    redirect("/");
  }

  const { activeChats, archivedChats, lastActiveTitle } = await getChatRouteData(
    appUser.id,
  );

  return (
    <ChatRouteShell
      fallbackTitle={lastActiveTitle}
      activeChats={activeChats}
      archivedChats={archivedChats}
      isTierTwoReady
    >
      {children}
    </ChatRouteShell>
  );
}
