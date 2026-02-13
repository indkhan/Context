import type { MessageRole, Prisma } from "@prisma/client";
import type { UIMessage } from "ai";

export function toMessageRole(role: string): MessageRole {
  switch (role) {
    case "assistant":
    case "user":
    case "system":
    case "tool":
      return role;
    default:
      return "assistant";
  }
}

export function extractContentText(message: UIMessage): string {
  if (!message.parts) {
    return "";
  }

  return message.parts
    .map((part) => {
      if (part.type === "text") {
        return part.text;
      }

      if (part.type === "reasoning") {
        return part.text;
      }

      return "";
    })
    .join("\n")
    .trim();
}

export function serializeParts(message: UIMessage): Prisma.InputJsonValue {
  return (message.parts ?? []) as Prisma.InputJsonValue;
}

type StoredMessage = {
  id: string;
  uiMessageId: string | null;
  role: MessageRole;
  parts: Prisma.JsonValue;
};

export function toUIMessage(message: StoredMessage): UIMessage {
  const role: UIMessage["role"] =
    message.role === "tool" ? "assistant" : message.role;

  return {
    id: message.uiMessageId ?? message.id,
    role,
    parts: Array.isArray(message.parts) ? (message.parts as UIMessage["parts"]) : [],
  };
}
