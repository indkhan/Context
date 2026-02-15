import { prisma } from "@/lib/prisma";
import { toChatListItem } from "@/lib/server/chat-mappers";
import type { ChatListItem } from "@/lib/types/chat";

type ChatRouteData = {
  activeChats: ChatListItem[];
  archivedChats: ChatListItem[];
  lastActiveTitle: string;
};

export async function getChatRouteData(userId: string): Promise<ChatRouteData> {
  const chats = await prisma.chat.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });

  const activeChats = chats.filter((item) => !item.archived).map(toChatListItem);
  const archivedChats = chats.filter((item) => item.archived).map(toChatListItem);
  const lastActiveTitle = activeChats[0]?.title || "New Chat";

  return { activeChats, archivedChats, lastActiveTitle };
}

export async function getChatLists(userId: string): Promise<{
  activeChats: ChatListItem[];
  archivedChats: ChatListItem[];
}> {
  const { activeChats, archivedChats } = await getChatRouteData(userId);
  return { activeChats, archivedChats };
}

export async function getLastActiveChatTitle(userId: string): Promise<string> {
  const { lastActiveTitle } = await getChatRouteData(userId);
  return lastActiveTitle;
}
