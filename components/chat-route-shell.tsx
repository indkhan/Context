"use client";

import { ChatSidebar } from "@/components/chat-sidebar";
import { cn } from "@/lib/utils";
import type { ChatListItem } from "@/lib/types/chat";
import { UserButton } from "@clerk/nextjs";
import { Menu, Settings } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type ChatRouteShellProps = {
  children: React.ReactNode;
  fallbackTitle: string;
  activeChats: ChatListItem[];
  archivedChats: ChatListItem[];
  isTierTwoReady: boolean;
};

export function ChatRouteShell({
  children,
  fallbackTitle,
  activeChats,
  archivedChats,
  isTierTwoReady,
}: ChatRouteShellProps) {
  const router = useRouter();
  const params = useParams<{ chatId?: string }>();
  const chatId = params?.chatId ?? null;
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(false);
  const [desktopSidebarMode, setDesktopSidebarMode] = useState<
    "manual" | "hover" | null
  >(null);

  const resolvedTitle = useMemo(() => {
    if (!chatId) {
      return fallbackTitle;
    }

    const match = [...activeChats, ...archivedChats].find((item) => item.id === chatId);
    return match?.title || fallbackTitle;
  }, [activeChats, archivedChats, chatId, fallbackTitle]);

  const readyTitle = useMemo(
    () => (isTierTwoReady ? resolvedTitle : `${resolvedTitle} - ready`),
    [isTierTwoReady, resolvedTitle],
  );

  const refresh = () => router.refresh();

  const handleRenameChat = async (targetChatId: string, nextTitle: string) => {
    const response = await fetch(`/api/chats/${targetChatId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rename", title: nextTitle }),
    });

    if (!response.ok) {
      toast.error("Failed to rename chat.");
      return;
    }

    refresh();
  };

  const handleToggleArchive = async (targetChatId: string, archived: boolean) => {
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

    refresh();
  };

  const handleDeleteChat = async (targetChatId: string) => {
    const response = await fetch(`/api/chats/${targetChatId}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      toast.error("Failed to delete chat.");
      return;
    }

    if (targetChatId === chatId) {
      router.push("/chat");
      return;
    }

    refresh();
  };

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
          isLoading={!isTierTwoReady}
          onNavigate={() => {
            if (desktopSidebarMode === "hover") {
              setIsDesktopSidebarOpen(false);
              setDesktopSidebarMode(null);
            }
          }}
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
            isLoading={!isTierTwoReady}
            onNavigate={() => setIsMobileSidebarOpen(false)}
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
              {readyTitle}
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

        {children}
      </div>
    </div>
  );
}

