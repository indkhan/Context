import { prisma } from "@/lib/prisma";
import { toChatListItem } from "@/lib/server/chat-mappers";
import type { ChatListItem } from "@/lib/types/chat";

export async function getChatLists(userId: string): Promise<{
  activeChats: ChatListItem[];
  archivedChats: ChatListItem[];
}> {
  const chats = await prisma.chat.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });

  const activeChats = chats.filter((item) => !item.archived).map(toChatListItem);
  const archivedChats = chats.filter((item) => item.archived).map(toChatListItem);

  return { activeChats, archivedChats };
}

export async function getLastActiveChatTitle(userId: string): Promise<string> {
  const chat = await prisma.chat.findFirst({
    where: { userId, archived: false },
    orderBy: { updatedAt: "desc" },
    select: { title: true },
  });

  return chat?.title || "New Chat";
}
