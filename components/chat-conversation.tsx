"use client";

import type { modelID } from "@/ai/providers";
import { Messages } from "@/components/messages";
import { ProjectOverview } from "@/components/project-overview";
import { Textarea } from "@/components/textarea";
import type { ChatListItem } from "@/lib/types/chat";
import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

type ChatConversationProps = {
  chatId: string | null;
  initialMessages: UIMessage[];
  initialSelectedModel: modelID;
};

export function ChatConversation({
  chatId,
  initialMessages,
  initialSelectedModel,
}: ChatConversationProps) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [selectedModel, setSelectedModel] = useState<modelID>(initialSelectedModel);
  const [isCreatingFromDraft, setIsCreatingFromDraft] = useState(false);
  const pendingCreatedChatIdRef = useRef<string | null>(null);

  const { sendMessage, messages, status, stop } = useChat({
    id: chatId ?? "draft-chat",
    messages: initialMessages,
    onFinish: async () => {
      router.refresh();
      if (!chatId && pendingCreatedChatIdRef.current) {
        router.replace(`/chat/${pendingCreatedChatIdRef.current}`);
      }
    },
    onError: (error) => {
      toast.error(
        error.message.length > 0
          ? error.message
          : "An error occured, please try again later.",
        { position: "top-center", richColors: true },
      );
      if (!chatId && pendingCreatedChatIdRef.current) {
        router.replace(`/chat/${pendingCreatedChatIdRef.current}`);
      }
    },
  });

  const isLoading =
    status === "streaming" || status === "submitted" || isCreatingFromDraft;
  const scrollTrigger = useMemo(() => {
    const latestMessage = messages.at(-1);
    if (!latestMessage) {
      return 0;
    }

    const latestContentSignal =
      latestMessage.parts?.reduce((total, part) => {
        if (part.type === "text" || part.type === "reasoning") {
          return total + part.text.length;
        }

        return total + 1;
      }, 0) ?? 0;

    return messages.length * 100_000 + latestContentSignal;
  }, [messages]);

  const ensureChatId = async (): Promise<string | null> => {
    if (chatId) {
      return chatId;
    }

    if (pendingCreatedChatIdRef.current) {
      return pendingCreatedChatIdRef.current;
    }

    setIsCreatingFromDraft(true);
    try {
      const response = await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedModel }),
      });

      if (!response.ok) {
        toast.error("Failed to create a new chat.");
        return null;
      }

      const data: { chat: ChatListItem } = await response.json();
      pendingCreatedChatIdRef.current = data.chat.id;
      return data.chat.id;
    } finally {
      setIsCreatingFromDraft(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedInput = input.trim();
    if (!trimmedInput || isLoading) {
      return;
    }

    const targetChatId = await ensureChatId();
    if (!targetChatId) {
      return;
    }

    sendMessage(
      { text: trimmedInput },
      {
        body: {
          chatId: targetChatId,
          selectedModel,
        },
      },
    );
    setInput("");
  };

  return (
    <>
      {messages.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-xl w-full">
            <ProjectOverview />
          </div>
        </div>
      ) : (
        <Messages
          messages={messages}
          isLoading={isLoading}
          status={status}
          scrollTrigger={scrollTrigger}
        />
      )}

      <form
        onSubmit={(e) => {
          void handleFormSubmit(e);
        }}
        className="pb-6 bg-white dark:bg-black w-full max-w-3xl mx-auto px-4"
      >
        <Textarea
          selectedModel={selectedModel}
          setSelectedModel={setSelectedModel}
          handleInputChange={(e) => setInput(e.currentTarget.value)}
          input={input}
          isLoading={isLoading}
          status={status}
          stop={() => {
            void stop();
          }}
        />
      </form>
    </>
  );
}
