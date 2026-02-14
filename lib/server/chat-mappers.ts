import type { ChatDetail, ChatListItem } from "@/lib/types/chat";
import { toUIMessage } from "@/lib/server/message-utils";

type ChatRow = {
  id: string;
  title: string | null;
  selectedModel: string;
  archived: boolean;
  updatedAt: Date;
  createdAt: Date;
};

type MessageRow = {
  id: string;
  uiMessageId: string | null;
  role: "assistant" | "user" | "system" | "tool";
  parts: unknown;
};

export function toChatListItem(chat: ChatRow): ChatListItem {
  return {
    id: chat.id,
    title: chat.title,
    selectedModel: chat.selectedModel,
    archived: chat.archived,
    updatedAt: chat.updatedAt.toISOString(),
    createdAt: chat.createdAt.toISOString(),
  };
}

export function toChatDetail(chat: ChatRow & { messages: MessageRow[] }): ChatDetail {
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
