import { defaultModel, modelID } from "@/ai/providers";
import { ChatConversation } from "@/components/chat-conversation";
import { prisma } from "@/lib/prisma";
import { getOrCreateUserFromClerk } from "@/lib/server/auth-user";
import { toUIMessage, type StoredMessage } from "@/lib/server/message-utils";
import { notFound, redirect } from "next/navigation";

type ChatPageProps = {
  params: Promise<{ chatId: string }>;
};

async function ChatPageContent({
  userId,
  params,
}: {
  userId: string;
  params: Promise<{ chatId: string }>;
}) {
  const { chatId } = await params;

  const chat = await prisma.chat.findFirst({
    where: { id: chatId, userId },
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
      initialMessages={chat.messages.map((message) =>
        toUIMessage({
          id: message.id,
          uiMessageId: message.uiMessageId,
          role: message.role as StoredMessage["role"],
          parts: message.parts,
        }),
      )}
      initialSelectedModel={(chat.selectedModel || defaultModel) as modelID}
    />
  );
}

export default async function ChatPage({ params }: ChatPageProps) {
  const appUser = await getOrCreateUserFromClerk();
  if (!appUser) {
    redirect("/");
  }

  return <ChatPageContent userId={appUser.id} params={params} />;
}
