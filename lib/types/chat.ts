import type { UIMessage } from "ai";

export type ChatListItem = {
  id: string;
  title: string | null;
  selectedModel: string;
  archived: boolean;
  updatedAt: string;
  createdAt: string;
};

export type ChatDetail = ChatListItem & {
  messages: UIMessage[];
};
