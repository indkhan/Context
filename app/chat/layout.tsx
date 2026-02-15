import { ChatRouteShell } from "@/components/chat-route-shell";
import { getOrCreateUserFromClerk } from "@/lib/server/auth-user";
import { getChatLists, getLastActiveChatTitle } from "@/lib/server/chat-route-data";
import { redirect } from "next/navigation";
import { Suspense } from "react";

type ChatLayoutProps = {
  children: React.ReactNode;
};

export default async function ChatLayout({ children }: ChatLayoutProps) {
  const appUser = await getOrCreateUserFromClerk();
  if (!appUser) {
    redirect("/");
  }

  const lastActiveTitle = await getLastActiveChatTitle(appUser.id);

  return (
    <Suspense
      fallback={
        <ChatRouteShell
          fallbackTitle={lastActiveTitle}
          activeChats={[]}
          archivedChats={[]}
          isTierTwoReady={false}
        >
          {children}
        </ChatRouteShell>
      }
    >
      <ChatLayoutTierTwo userId={appUser.id} fallbackTitle={lastActiveTitle}>
        {children}
      </ChatLayoutTierTwo>
    </Suspense>
  );
}

async function ChatLayoutTierTwo({
  children,
  userId,
  fallbackTitle,
}: {
  children: React.ReactNode;
  userId: string;
  fallbackTitle: string;
}) {
  const { activeChats, archivedChats } = await getChatLists(userId);

  return (
    <ChatRouteShell
      fallbackTitle={fallbackTitle}
      activeChats={activeChats}
      archivedChats={archivedChats}
      isTierTwoReady
    >
      {children}
    </ChatRouteShell>
  );
}
