import type { ChatListItem, ChatDetail } from "@/lib/types/chat";

const chatDetailsById = new Map<string, ChatDetail>();
const chatMetadataById = new Map<string, ChatListItem>();

export function setCachedChatDetail(detail: ChatDetail): void {
  chatDetailsById.set(detail.id, detail);
  chatMetadataById.set(detail.id, {
    id: detail.id,
    title: detail.title,
    selectedModel: detail.selectedModel,
    archived: detail.archived,
    updatedAt: detail.updatedAt,
    createdAt: detail.createdAt,
  });
}

export function getCachedChatDetail(chatId: string): ChatDetail | undefined {
  return chatDetailsById.get(chatId);
}

export function cacheChatLists(active: ChatListItem[], archived: ChatListItem[]): void {
  for (const item of [...active, ...archived]) {
    chatMetadataById.set(item.id, item);
  }
}

export function upsertCachedChatMetadata(chat: ChatListItem): void {
  chatMetadataById.set(chat.id, chat);

  const cachedDetail = chatDetailsById.get(chat.id);
  if (!cachedDetail) {
    return;
  }

  chatDetailsById.set(chat.id, {
    ...cachedDetail,
    ...chat,
  });
}

export function removeCachedChat(chatId: string): void {
  chatMetadataById.delete(chatId);
  chatDetailsById.delete(chatId);
}

export function getCachedChatMetadata(chatId: string): ChatListItem | undefined {
  return chatMetadataById.get(chatId);
}
