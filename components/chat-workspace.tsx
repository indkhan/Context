"use client";

import type { modelID } from "@/ai/providers";
import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { CircleUserRound, Menu } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { UserButton } from "@clerk/nextjs";
import type { ChatListItem } from "@/lib/types/chat";
import { Messages } from "@/components/messages";
import { ProjectOverview } from "@/components/project-overview";
import { Textarea } from "@/components/textarea";
import { ChatSidebar } from "@/components/chat-sidebar";
import { cn } from "@/lib/utils";

type ChatWorkspaceProps = {
  chatId: string;
  initialMessages: UIMessage[];
  initialSelectedModel: modelID;
  initialActiveChats: ChatListItem[];
  initialArchivedChats: ChatListItem[];
};

export default function ChatWorkspace({
  chatId,
  initialMessages,
  initialSelectedModel,
  initialActiveChats,
  initialArchivedChats,
}: ChatWorkspaceProps) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [selectedModel, setSelectedModel] = useState<modelID>(initialSelectedModel);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeChats, setActiveChats] = useState<ChatListItem[]>(initialActiveChats);
  const [archivedChats, setArchivedChats] = useState<ChatListItem[]>(initialArchivedChats);

  const refreshChatLists = useCallback(async () => {
    const response = await fetch("/api/chats", { cache: "no-store" });
    if (!response.ok) {
      return;
    }

    const data: { active: ChatListItem[]; archived: ChatListItem[] } =
      await response.json();
    setActiveChats(data.active);
    setArchivedChats(data.archived);
  }, []);

  const { sendMessage, messages, status, stop } = useChat({
    id: chatId,
    messages: initialMessages,
    onFinish: async () => {
      await refreshChatLists();
    },
    onError: (error) => {
      toast.error(
        error.message.length > 0
          ? error.message
          : "An error occured, please try again later.",
        { position: "top-center", richColors: true },
      );
    },
  });

  const isLoading = status === "streaming" || status === "submitted";

  const currentTitle = useMemo(() => {
    const chat = [...activeChats, ...archivedChats].find((item) => item.id === chatId);
    return chat?.title || "New Chat";
  }, [activeChats, archivedChats, chatId]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedInput = input.trim();
    if (!trimmedInput || isLoading) {
      return;
    }

    sendMessage(
      { text: trimmedInput },
      {
        body: {
          chatId,
          selectedModel,
        },
      },
    );
    setInput("");
  };

  return (
    <div className="h-dvh w-full flex overflow-hidden">
      <div className="hidden md:block md:w-72">
        <ChatSidebar
          activeChats={activeChats}
          archivedChats={archivedChats}
          currentChatId={chatId}
          onNewChat={async () => {
            const response = await fetch("/api/chats", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ selectedModel }),
            });

            if (!response.ok) {
              toast.error("Failed to create a new chat.");
              return;
            }

            const data: { chat: ChatListItem } = await response.json();
            router.push(`/chat/${data.chat.id}`);
          }}
          onRenameChat={async (targetChatId, title) => {
            const response = await fetch(`/api/chats/${targetChatId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "rename", title }),
            });

            if (!response.ok) {
              toast.error("Failed to rename chat.");
              return;
            }

            await refreshChatLists();
          }}
          onToggleArchive={async (targetChatId, archived) => {
            const response = await fetch(`/api/chats/${targetChatId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: archived ? "archive" : "unarchive" }),
            });

            if (!response.ok) {
              toast.error(`Failed to ${archived ? "archive" : "unarchive"} chat.`);
              return;
            }

            if (archived && targetChatId === chatId) {
              router.push("/chat");
              return;
            }

            await refreshChatLists();
          }}
        />
      </div>

      <div
        className={cn(
          "fixed inset-0 z-50 md:hidden transition-opacity",
          isSidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
        )}
      >
        <button
          type="button"
          className="absolute inset-0 bg-black/40"
          onClick={() => setIsSidebarOpen(false)}
          aria-label="Close sidebar"
        />
        <div className="absolute left-0 top-0 h-full w-72">
          <ChatSidebar
            activeChats={activeChats}
            archivedChats={archivedChats}
            currentChatId={chatId}
            onNavigate={() => setIsSidebarOpen(false)}
            onNewChat={async () => {
              const response = await fetch("/api/chats", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ selectedModel }),
              });

              if (!response.ok) {
                toast.error("Failed to create a new chat.");
                return;
              }

              const data: { chat: ChatListItem } = await response.json();
              setIsSidebarOpen(false);
              router.push(`/chat/${data.chat.id}`);
            }}
            onRenameChat={async (targetChatId, title) => {
              const response = await fetch(`/api/chats/${targetChatId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "rename", title }),
              });

              if (!response.ok) {
                toast.error("Failed to rename chat.");
                return;
              }

              await refreshChatLists();
            }}
            onToggleArchive={async (targetChatId, archived) => {
              const response = await fetch(`/api/chats/${targetChatId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: archived ? "archive" : "unarchive" }),
              });

              if (!response.ok) {
                toast.error(`Failed to ${archived ? "archive" : "unarchive"} chat.`);
                return;
              }

              if (archived && targetChatId === chatId) {
                setIsSidebarOpen(false);
                router.push("/chat");
                return;
              }

              await refreshChatLists();
            }}
          />
        </div>
      </div>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between px-3 sm:px-4">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              className="md:hidden inline-flex items-center justify-center rounded-md border border-zinc-300 dark:border-zinc-700 size-8"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu className="size-4" />
            </button>
            <Link href="/chat" className="font-semibold text-sm sm:text-base truncate">
              {currentTitle}
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="inline-flex size-8 items-center justify-center rounded-md border border-zinc-300 text-zinc-600 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-zinc-100"
              aria-label="Open profile settings"
              title="Profile settings"
            >
              <CircleUserRound className="size-4" />
            </Link>
            <UserButton afterSignOutUrl="/" />
          </div>
        </header>

        {messages.length === 0 ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-xl w-full">
              <ProjectOverview />
            </div>
          </div>
        ) : (
          <Messages messages={messages} isLoading={isLoading} status={status} />
        )}

        <form
          onSubmit={handleFormSubmit}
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
      </div>
    </div>
  );
}
