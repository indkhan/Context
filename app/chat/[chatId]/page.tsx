import { defaultModel, modelID } from "@/ai/providers";
import ChatWorkspace from "@/components/chat-workspace";
import { prisma } from "@/lib/prisma";
import { getOrCreateUserFromClerk } from "@/lib/server/auth-user";
import { toChatListItem } from "@/lib/server/chat-mappers";
import { toUIMessage, type StoredMessage } from "@/lib/server/message-utils";
import type { ChatListItem } from "@/lib/types/chat";
import { notFound, redirect } from "next/navigation";

type ChatPageProps = {
  params: Promise<{ chatId: string }>;
};

export default async function ChatPage({ params }: ChatPageProps) {
  const appUser = await getOrCreateUserFromClerk();
  if (!appUser) {
    redirect("/");
  }

  const { chatId } = await params;

  const [chat, chats] = await Promise.all([
    prisma.chat.findFirst({
      where: { id: chatId, userId: appUser.id },
      include: {
        messages: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        },
      },
    }),
    prisma.chat.findMany({
      where: { userId: appUser.id },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const isActiveChat = (item: { archived: boolean }) => !item.archived;
  const isArchivedChat = (item: { archived: boolean }) => item.archived;

  if (!chat) {
    notFound();
  }

  const activeChats: ChatListItem[] = chats
    .filter(isActiveChat)
    .map(toChatListItem);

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
