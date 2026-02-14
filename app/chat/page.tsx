import { defaultModel, modelID } from "@/ai/providers";
import ChatWorkspace from "@/components/chat-workspace";
import { ChatWorkspaceShell } from "@/components/chat-workspace-shell";
import { prisma } from "@/lib/prisma";
import {
  getOrCreateProfile,
  getSessionUserIdentity,
  syncUserRecordIfNeeded,
} from "@/lib/server/auth-user";
import { toChatListItem } from "@/lib/server/chat-mappers";
import type { ChatListItem } from "@/lib/types/chat";
import { redirect } from "next/navigation";
import { Suspense } from "react";

async function ChatLandingContent({ userId }: { userId: string }) {
  const [profile, chats] = await Promise.all([
    getOrCreateProfile(userId),
    prisma.chat.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const isActiveChat = (item: { archived: boolean }) => !item.archived;
  const isArchivedChat = (item: { archived: boolean }) => item.archived;

  const activeChats: ChatListItem[] = chats.filter(isActiveChat).map(toChatListItem);

  const archivedChats: ChatListItem[] = chats
    .filter(isArchivedChat)
    .map(toChatListItem);

  return (
    <ChatWorkspace
      chatId={null}
      initialMessages={[]}
      initialSelectedModel={(profile.defaultModel || defaultModel) as modelID}
      initialActiveChats={activeChats}
      initialArchivedChats={archivedChats}
      initialChatDetail={null}
    />
  );
}

export default async function ChatLandingPage() {
  const identity = await getSessionUserIdentity();
  if (!identity) {
    redirect("/");
  }

  const appUser = await syncUserRecordIfNeeded(identity, { enrichFromClerk: false });
  if (!appUser) {
    redirect("/");
  }

  void syncUserRecordIfNeeded(identity, { enrichFromClerk: true });

  return (
    <Suspense fallback={<ChatWorkspaceShell />}>
      <ChatLandingContent userId={appUser.id} />
    </Suspense>
  );
}
