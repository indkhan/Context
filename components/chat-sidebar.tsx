"use client";

import type { ChatListItem } from "@/lib/types/chat";
import {
  Archive,
  ArchiveRestore,
  MessageSquarePlus,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

type ChatSidebarProps = {
  activeChats: ChatListItem[];
  archivedChats: ChatListItem[];
  currentChatId: string | null;
  onNewChat: () => Promise<void>;
  onRenameChat: (chatId: string, title: string) => Promise<void>;
  onToggleArchive: (chatId: string, archived: boolean) => Promise<void>;
  onDeleteChat: (chatId: string) => Promise<void>;
  onNavigate?: () => void;
  onPrefetchChat?: (chatId: string) => void;
  isLoading?: boolean;
};

function formatTimestamp(value: string): string {
  const date = new Date(value);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function ChatSidebar({
  activeChats,
  archivedChats,
  currentChatId,
  onNewChat,
  onRenameChat,
  onToggleArchive,
  onDeleteChat,
  onNavigate,
  onPrefetchChat = () => {},
  isLoading = false,
}: ChatSidebarProps) {
  const [isCreatingChat, setIsCreatingChat] = useState(false);
  const [isArchivedExpanded, setIsArchivedExpanded] = useState(false);

  const orderedActive = useMemo(
    () =>
      [...activeChats].sort(
        (a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt),
      ),
    [activeChats],
  );

  const orderedArchived = useMemo(
    () =>
      [...archivedChats].sort(
        (a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt),
      ),
    [archivedChats],
  );

  return (
    <aside className="w-full h-full bg-zinc-50 border-r border-zinc-200 dark:bg-zinc-950 dark:border-zinc-800 flex flex-col">
      <div className="p-3 border-b border-zinc-200 dark:border-zinc-800">
        <button
          type="button"
          className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 px-3 py-2 text-sm font-medium hover:opacity-90 disabled:opacity-60"
          onClick={async () => {
            setIsCreatingChat(true);
            try {
              await onNewChat();
            } finally {
              setIsCreatingChat(false);
            }
          }}
          disabled={isCreatingChat}
        >
          <MessageSquarePlus className="size-4" />
          {isCreatingChat ? "Creating..." : "New Chat"}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
        <section className="space-y-1">
          <p className="px-2 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Active
          </p>
          {isLoading ? (
            <div className="space-y-2 px-2 py-1">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={`active-skeleton-${index}`}
                  className="rounded-md border border-zinc-200 dark:border-zinc-800 px-2 py-2"
                >
                  <div className="h-4 w-3/4 rounded bg-zinc-200/90 dark:bg-zinc-800/90 animate-pulse subtle-shimmer" />
                  <div className="mt-2 h-3 w-1/3 rounded bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse subtle-shimmer" />
                </div>
              ))}
            </div>
          ) : orderedActive.length === 0 ? (
            <p className="px-2 py-1 text-sm text-zinc-500">No active chats</p>
          ) : (
            orderedActive.map((chat) => (
              <div
                key={chat.id}
                className={cn(
                  "group rounded-md border px-2 py-2",
                  chat.id === currentChatId
                    ? "border-zinc-900 bg-zinc-100 dark:border-zinc-100 dark:bg-zinc-900"
                    : "border-transparent hover:border-zinc-200 dark:hover:border-zinc-700",
                )}
              >
                <Link
                  href={`/chat/${chat.id}`}
                  className="block"
                  onClick={onNavigate}
                  onMouseEnter={() => onPrefetchChat(chat.id)}
                  onFocus={() => onPrefetchChat(chat.id)}
                >
                  <p className="text-sm font-medium truncate">
                    {chat.title || "New Chat"}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {formatTimestamp(chat.updatedAt)}
                  </p>
                </Link>
                <div className="mt-2 flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
                    onClick={async () => {
                      const title = window.prompt("Rename chat", chat.title || "");
                      if (!title || !title.trim()) {
                        return;
                      }
                      await onRenameChat(chat.id, title.trim());
                    }}
                  >
                    <Pencil className="size-3" />
                    Rename
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
                    onClick={() => onToggleArchive(chat.id, true)}
                  >
                    <Archive className="size-3" />
                    Archive
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                    onClick={async () => {
                      if (!window.confirm("Delete this chat permanently?")) {
                        return;
                      }
                      await onDeleteChat(chat.id);
                    }}
                  >
                    <Trash2 className="size-3" />
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="space-y-1">
          <button
            type="button"
            className="w-full px-2 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400"
            onClick={() => setIsArchivedExpanded((prev) => !prev)}
          >
            Archived ({orderedArchived.length}) {isArchivedExpanded ? "-" : "+"}
          </button>
          {isArchivedExpanded && (
            <>
              {isLoading ? (
                <div className="space-y-2 px-2 py-1">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div
                      key={`archived-skeleton-${index}`}
                      className="rounded-md px-2 py-2"
                    >
                      <div className="h-4 w-2/3 rounded bg-zinc-200/80 dark:bg-zinc-800/80 animate-pulse subtle-shimmer" />
                    </div>
                  ))}
                </div>
              ) : orderedArchived.length === 0 ? (
                <p className="px-2 py-1 text-sm text-zinc-500">No archived chats</p>
              ) : (
                orderedArchived.map((chat) => (
                  <div
                    key={chat.id}
                    className="group rounded-md px-2 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    <Link
                      href={`/chat/${chat.id}`}
                      className="block"
                      onClick={onNavigate}
                      onMouseEnter={() => onPrefetchChat(chat.id)}
                      onFocus={() => onPrefetchChat(chat.id)}
                    >
                      <p className="text-sm font-medium truncate">
                        {chat.title || "New Chat"}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {formatTimestamp(chat.updatedAt)}
                      </p>
                    </Link>
                    <div className="mt-2 flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 text-xs text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
                        onClick={() => onToggleArchive(chat.id, false)}
                      >
                        <ArchiveRestore className="size-3" />
                        Unarchive
                      </button>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                        onClick={async () => {
                          if (!window.confirm("Delete this chat permanently?")) {
                            return;
                          }
                          await onDeleteChat(chat.id);
                        }}
                      >
                        <Trash2 className="size-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </section>
      </div>
    </aside>
  );
}
