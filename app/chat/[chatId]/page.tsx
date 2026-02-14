import { defaultModel, modelID } from "@/ai/providers";
import ChatWorkspace from "@/components/chat-workspace";
import { ChatWorkspaceShell } from "@/components/chat-workspace-shell";
import { prisma } from "@/lib/prisma";
import {
  getSessionUserIdentity,
  syncUserRecordIfNeeded,
} from "@/lib/server/auth-user";
import { toChatListItem } from "@/lib/server/chat-mappers";
import { toUIMessage, type StoredMessage } from "@/lib/server/message-utils";
import type { ChatListItem } from "@/lib/types/chat";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

type ChatPageProps = {
  params: Promise<{ chatId: string }>;
};

async function ChatPageContent({
  userId,
  params,
}: {
  userId: string;
  params: Promise<{ chatId: string }>;
}) {
  const { chatId } = await params;

  const [chat, chats] = await Promise.all([
    prisma.chat.findFirst({
      where: { id: chatId, userId },
      include: {
        messages: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        },
      },
    }),
    prisma.chat.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const isActiveChat = (item: { archived: boolean }) => !item.archived;
  const isArchivedChat = (item: { archived: boolean }) => item.archived;

  if (!chat) {
    notFound();
  }

  const activeChats: ChatListItem[] = chats.filter(isActiveChat).map(toChatListItem);

  const archivedChats: ChatListItem[] = chats
    .filter(isArchivedChat)
    .map(toChatListItem);

  return (
    <ChatWorkspace
      key={chat.id}
      chatId={chat.id}
      initialMessages={chat.messages.map((message: StoredMessage) =>
        toUIMessage({
          id: message.id,
          uiMessageId: message.uiMessageId,
          role: message.role,
          parts: message.parts,
        }),
      )}
      initialSelectedModel={(chat.selectedModel || defaultModel) as modelID}
      initialActiveChats={activeChats}
      initialArchivedChats={archivedChats}
    />
  );
}

export default async function ChatPage({ params }: ChatPageProps) {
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
      <ChatPageContent userId={appUser.id} params={params} />
    </Suspense>
  );
}
