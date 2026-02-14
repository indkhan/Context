import { defaultModel, modelID } from "@/ai/providers";
import ChatWorkspace from "@/components/chat-workspace";
import { prisma } from "@/lib/prisma";
import { getOrCreateProfile, getOrCreateUserFromClerk } from "@/lib/server/auth-user";
import { toChatListItem } from "@/lib/server/chat-mappers";
import type { ChatListItem } from "@/lib/types/chat";
import { redirect } from "next/navigation";

export default async function ChatLandingPage() {
  const appUser = await getOrCreateUserFromClerk();
  if (!appUser) {
    redirect("/");
  }

  const [profile, chats] = await Promise.all([
    getOrCreateProfile(appUser.id),
    prisma.chat.findMany({
      where: { userId: appUser.id },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const isActiveChat = (item: { archived: boolean }) => !item.archived;
  const isArchivedChat = (item: { archived: boolean }) => item.archived;

  const activeChats: ChatListItem[] = chats
    .filter(isActiveChat)
    .map(toChatListItem);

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
