import type { ChatDetail } from "@/lib/types/chat";

export type ChatDetailResponse = {
  chat: ChatDetail;
};

export function toCanonicalChatDetail(payload: ChatDetail | ChatDetailResponse): ChatDetail {
  return "chat" in payload ? payload.chat : payload;
}
