import type { Chat, Message } from "@prisma/client";
import type { ChatDetail, ChatListItem } from "@/lib/types/chat";
import { toUIMessage } from "@/lib/server/message-utils";

export function toChatListItem(chat: Chat): ChatListItem {
  return {
    id: chat.id,
    title: chat.title,
    selectedModel: chat.selectedModel,
    archived: chat.archived,
    updatedAt: chat.updatedAt.toISOString(),
    createdAt: chat.createdAt.toISOString(),
  };
}

export function toChatDetail(chat: Chat & { messages: Message[] }): ChatDetail {
  return {
    ...toChatListItem(chat),
    messages: chat.messages.map((message) =>
      toUIMessage({
        id: message.id,
        uiMessageId: message.uiMessageId,
        role: message.role,
        parts: message.parts,
      }),
    ),
  };
}
