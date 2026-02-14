"use client";

import type { modelID } from "@/ai/providers";
import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { Menu, Settings } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { UserButton } from "@clerk/nextjs";
import { Messages } from "@/components/messages";
import { ProjectOverview } from "@/components/project-overview";
import { Textarea } from "@/components/textarea";
import { ChatSidebar } from "@/components/chat-sidebar";
import {
  cacheChatLists,
  getCachedChatDetail,
  removeCachedChat,
  setCachedChatDetail,
  upsertCachedChatMetadata,
} from "@/lib/chat-cache";
import { toCanonicalChatDetail, type ChatDetailResponse } from "@/lib/chat-detail";
import type { ChatDetail, ChatListItem } from "@/lib/types/chat";
import { cn } from "@/lib/utils";

type ChatWorkspaceProps = {
  chatId: string | null;
  initialMessages: UIMessage[];
  initialSelectedModel: modelID;
  initialActiveChats: ChatListItem[];
  initialArchivedChats: ChatListItem[];
  initialChatDetail: ChatDetail | null;
};

function getLatestAssistantChunkSignature(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message.role !== "assistant") {
      continue;
    }

    return (
      message.parts
        ?.map((part) => {
          if (part.type === "text") {
            return `text:${part.text}`;
          }

          return part.type;
        })
        .join("|") ?? ""
    );
  }

  return "";
}

export default function ChatWorkspace({
  chatId,
  initialMessages,
  initialSelectedModel,
  initialActiveChats,
  initialArchivedChats,
  initialChatDetail,
}: ChatWorkspaceProps) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [selectedModel, setSelectedModel] = useState<modelID>(initialSelectedModel);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(false);
  const [desktopSidebarMode, setDesktopSidebarMode] = useState<
    "manual" | "hover" | null
  >(null);
  const [chatStore, setChatStore] = useState<Record<string, ChatListItem>>(() => {
    const merged = [...initialActiveChats, ...initialArchivedChats];
    return Object.fromEntries(merged.map((chat) => [chat.id, chat]));
  });
  const [chatOrder, setChatOrder] = useState<string[]>(() => [
    ...initialActiveChats,
    ...initialArchivedChats,
  ].map((chat) => chat.id));
  const [isCreatingFromDraft, setIsCreatingFromDraft] = useState(false);
  const pendingCreatedChatIdRef = useRef<string | null>(null);
  const optimisticDraftChatIdRef = useRef<string | null>(null);

  const activeChats = useMemo(
    () => chatOrder
      .map((id) => chatStore[id])
      .filter((item): item is ChatListItem => Boolean(item && !item.archived)),
    [chatOrder, chatStore],
  );

  const archivedChats = useMemo(
    () => chatOrder
      .map((id) => chatStore[id])
      .filter((item): item is ChatListItem => Boolean(item && item.archived)),
    [chatOrder, chatStore],
  );

  const mergeChat = useCallback((chat: ChatListItem) => {
    setChatStore((prev) => ({ ...prev, [chat.id]: chat }));
    setChatOrder((prev) => {
      if (prev.includes(chat.id)) {
        return prev;
      }

      return [chat.id, ...prev];
    });
  }, []);

  const removeChat = useCallback((targetChatId: string) => {
    setChatStore((prev) => {
      if (!prev[targetChatId]) {
        return prev;
      }

      const next = { ...prev };
      delete next[targetChatId];
      return next;
    });
    setChatOrder((prev) => prev.filter((id) => id !== targetChatId));
  }, []);

  useEffect(() => {
    cacheChatLists(initialActiveChats, initialArchivedChats);
  }, [initialActiveChats, initialArchivedChats]);

  useEffect(() => {
    if (initialChatDetail) {
      setCachedChatDetail(initialChatDetail);
    }
  }, [initialChatDetail]);

  const optimisticInitialMessages = useMemo(() => {
    if (!chatId) {
      return initialMessages;
    }

    return getCachedChatDetail(chatId)?.messages ?? initialMessages;
  }, [chatId, initialMessages]);

  const refreshChatLists = useCallback(async () => {
    const response = await fetch("/api/chats", { cache: "no-store" });
    if (!response.ok) {
      return;
    }

    const data: { active: ChatListItem[]; archived: ChatListItem[] } =
      await response.json();

    cacheChatLists(data.active, data.archived);
    setActiveChats(data.active);
    setArchivedChats(data.archived);
  }, []);

  const { sendMessage, messages, setMessages, status, stop } = useChat({
    id: chatId ?? "draft-chat",
    messages: optimisticInitialMessages,
    onFinish: async () => {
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

  useEffect(() => {
    if (!chatId) {
      return;
    }

    const cached = getCachedChatDetail(chatId);
    if (cached) {
      setMessages(cached.messages);
    }

    const sync = async () => {
      const response = await fetch(`/api/chats/${chatId}`, { cache: "no-store" });
      if (!response.ok) {
        return;
      }

      const payload: ChatDetailResponse = await response.json();
      const chatDetail = toCanonicalChatDetail(payload);
      setCachedChatDetail(chatDetail);
      setMessages(chatDetail.messages);
    };

    void sync();
  }, [chatId, setMessages]);

  const prefetchChat = useCallback(
    (targetChatId: string) => {
      const href = `/chat/${targetChatId}`;
      router.prefetch(href);

      if (getCachedChatDetail(targetChatId)) {
        return;
      }

      void fetch(`/api/chats/${targetChatId}`, { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) {
            return;
          }

          const payload: ChatDetailResponse = await response.json();
          setCachedChatDetail(toCanonicalChatDetail(payload));
        })
        .catch(() => {
          // Swallow prefetch errors.
        });
    },
    [router],
  );

  const isLoading =
    status === "streaming" || status === "submitted" || isCreatingFromDraft;

  const currentTitle = useMemo(() => {
    if (!chatId) {
      return "New Chat";
    }

    return chatStore[chatId]?.title || "New Chat";
  }, [chatId, chatStore]);

  const ensureChatId = useCallback(async (): Promise<string | null> => {
    if (chatId) {
      return chatId;
    }

    if (pendingCreatedChatIdRef.current) {
      return pendingCreatedChatIdRef.current;
    }

    setIsCreatingFromDraft(true);
    try {
      const optimisticId = `optimistic-${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      mergeChat({
        id: optimisticId,
        title: "New Chat",
        selectedModel,
        archived: false,
        createdAt: now,
        updatedAt: now,
      });

      const response = await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedModel }),
      });

      if (!response.ok) {
        removeChat(optimisticId);
        toast.error("Failed to create a new chat.");
        return null;
      }

      const data: { chat: ChatListItem } = await response.json();
      pendingCreatedChatIdRef.current = data.chat.id;
      upsertCachedChatMetadata(data.chat);
      setActiveChats((prev) => [
        data.chat,
        ...prev.filter((item) => item.id !== data.chat.id),
      ]);
      return data.chat.id;
    } finally {
      setIsCreatingFromDraft(false);
    }
  }, [chatId, mergeChat, removeChat, selectedModel]);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedInput = input.trim();
    if (!trimmedInput || isLoading) {
      return;
    }

    if (!chatId && !pendingCreatedChatIdRef.current && !optimisticDraftChatIdRef.current) {
      const optimisticChatId = `draft-${Date.now()}`;
      optimisticDraftChatIdRef.current = optimisticChatId;
      setActiveChats((prev) => [
        {
          id: optimisticChatId,
          title: "New Chat",
          selectedModel,
          archived: false,
          updatedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        },
        ...prev.filter((item) => item.id !== optimisticChatId),
      ]);
    }

    sendMessage(
      { text: trimmedInput },
      {
        body: {
          chatId: chatId ?? pendingCreatedChatIdRef.current ?? undefined,
          selectedModel,
        },
      },
    );
    setInput("");
  };


  useEffect(() => {
    if (chatId || pendingCreatedChatIdRef.current) {
      return;
    }

    const assistantMessageWithMetadata = [...messages]
      .reverse()
      .find((message) => message.role === "assistant" && message.metadata);

    if (!assistantMessageWithMetadata || typeof assistantMessageWithMetadata.metadata !== "object") {
      return;
    }

    const metadata = assistantMessageWithMetadata.metadata as {
      chatId?: string;
      chat?: ChatListItem;
    };

    if (!metadata.chatId) {
      return;
    }

    pendingCreatedChatIdRef.current = metadata.chatId;

    if (metadata.chat) {
      setActiveChats((prev) => [
        metadata.chat,
        ...prev.filter(
          (item) =>
            item.id !== metadata.chatId &&
            item.id !== optimisticDraftChatIdRef.current,
        ),
      ]);
      optimisticDraftChatIdRef.current = null;
    }

    router.replace(`/chat/${metadata.chatId}`);
  }, [chatId, messages, router]);

  const handleRenameChat = useCallback(
    async (targetChatId: string, title: string) => {
      const previousChat = chatStore[targetChatId];
      if (!previousChat) {
        return;
      }

      mergeChat({ ...previousChat, title });
      const response = await fetch(`/api/chats/${targetChatId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rename", title }),
      });

      if (!response.ok) {
        mergeChat(previousChat);
        toast.error("Failed to rename chat.");
        return;
      }

      const data: { chat: ChatListItem } = await response.json();
      upsertCachedChatMetadata(data.chat);
      await refreshChatLists();
    },
    [chatStore, mergeChat],
  );

  const handleToggleArchive = useCallback(
    async (targetChatId: string, archived: boolean) => {
      const previousChat = chatStore[targetChatId];
      if (!previousChat) {
        return;
      }

      mergeChat({ ...previousChat, archived });
      const response = await fetch(`/api/chats/${targetChatId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: archived ? "archive" : "unarchive" }),
      });

      if (!response.ok) {
        mergeChat(previousChat);
        toast.error(`Failed to ${archived ? "archive" : "unarchive"} chat.`);
        return;
      }

      const data: { chat: ChatListItem } = await response.json();
      upsertCachedChatMetadata(data.chat);

      if (archived && targetChatId === chatId) {
        router.push("/chat");
        return;
      }
    },
    [chatId, chatStore, mergeChat, router],
  );

  const handleDeleteChat = useCallback(
    async (targetChatId: string) => {
      const previousChat = chatStore[targetChatId];
      if (!previousChat) {
        return;
      }

      removeChat(targetChatId);
      const response = await fetch(`/api/chats/${targetChatId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        mergeChat(previousChat);
        toast.error("Failed to delete chat.");
        return;
      }

      removeCachedChat(targetChatId);

      if (targetChatId === chatId) {
        router.push("/chat");
        return;
      }
    },
    [chatId, chatStore, mergeChat, removeChat, router],
  );

  return (
    <div className="h-dvh w-full flex overflow-hidden">
      <div
        className="hidden md:block fixed left-0 top-0 h-full w-2 z-30"
        onMouseEnter={() => {
          if (isDesktopSidebarOpen) {
            return;
          }
          setDesktopSidebarMode("hover");
          setIsDesktopSidebarOpen(true);
        }}
      />

      <div
        className={cn(
          "hidden md:block fixed left-0 top-0 h-full w-72 z-40 transition-transform duration-200",
          isDesktopSidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
        onMouseLeave={() => {
          if (desktopSidebarMode === "hover") {
            setIsDesktopSidebarOpen(false);
            setDesktopSidebarMode(null);
          }
        }}
      >
        <ChatSidebar
          activeChats={activeChats}
          archivedChats={archivedChats}
          currentChatId={chatId}
          onNavigate={() => {
            if (desktopSidebarMode === "hover") {
              setIsDesktopSidebarOpen(false);
              setDesktopSidebarMode(null);
            }
          }}
          onPrefetchChat={prefetchChat}
          onNewChat={async () => {
            router.push("/chat");
          }}
          onRenameChat={handleRenameChat}
          onToggleArchive={handleToggleArchive}
          onDeleteChat={handleDeleteChat}
        />
      </div>

      <div
        className={cn(
          "fixed inset-0 z-50 md:hidden transition-opacity",
          isMobileSidebarOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none",
        )}
      >
        <button
          type="button"
          className="absolute inset-0 bg-black/40"
          onClick={() => setIsMobileSidebarOpen(false)}
          aria-label="Close sidebar"
        />
        <div className="absolute left-0 top-0 h-full w-72">
          <ChatSidebar
            activeChats={activeChats}
            archivedChats={archivedChats}
            currentChatId={chatId}
            onNavigate={() => setIsMobileSidebarOpen(false)}
            onPrefetchChat={prefetchChat}
            onNewChat={async () => {
              setIsMobileSidebarOpen(false);
              router.push("/chat");
            }}
            onRenameChat={handleRenameChat}
            onToggleArchive={async (targetChatId, archived) => {
              await handleToggleArchive(targetChatId, archived);
              if (archived && targetChatId === chatId) {
                setIsMobileSidebarOpen(false);
              }
            }}
            onDeleteChat={async (targetChatId) => {
              await handleDeleteChat(targetChatId);
              if (targetChatId === chatId) {
                setIsMobileSidebarOpen(false);
              }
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
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu className="size-4" />
            </button>
            <button
              type="button"
              className="hidden md:inline-flex items-center justify-center rounded-md border border-zinc-300 dark:border-zinc-700 size-8"
              onClick={() => {
                if (isDesktopSidebarOpen) {
                  setIsDesktopSidebarOpen(false);
                  setDesktopSidebarMode(null);
                  return;
                }

                setDesktopSidebarMode("manual");
                setIsDesktopSidebarOpen(true);
              }}
              aria-label="Toggle sidebar"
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
              <Settings className="size-4" />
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
      </div>
    </div>
  );
}
