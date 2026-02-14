import { defaultModel, modelID } from "@/ai/providers";
import { ChatConversation } from "@/components/chat-conversation";
import { prisma } from "@/lib/prisma";
import { getOrCreateUserFromClerk } from "@/lib/server/auth-user";
import { toUIMessage, type StoredMessage } from "@/lib/server/message-utils";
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

  const chat = await prisma.chat.findFirst({
    where: { id: chatId, userId: appUser.id },
    include: {
      messages: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      },
    },
  });

  if (!chat) {
    notFound();
  }

  return (
    <ChatConversation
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
    />
  );
}
