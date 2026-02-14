import type { UIMessage } from "ai";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo } from "react";
import { Message } from "./message";
import { useScrollToBottom } from "@/lib/hooks/use-scroll-to-bottom";

type MessagesProps = {
  messages: UIMessage[];
  isLoading: boolean;
  status: "error" | "submitted" | "streaming" | "ready";
  scrollTrigger: number;
};

export const Messages = ({
  messages,
  isLoading,
  status,
  scrollTrigger,
}: MessagesProps) => {
  const { containerRef, endRef, showJumpToLatest, scrollToLatest } =
    useScrollToBottom({
      status,
      scrollTrigger,
    });

  return (
    <div className="relative flex-1 min-h-0">
      <div
        className="flex-1 h-full space-y-4 overflow-y-auto py-8"
        ref={containerRef}
      >
        <div className="max-w-xl mx-auto pt-8">
          {messages.map((m, i) => (
            <Message
              key={m.id || `message-${i}`}
              isLatestMessage={i === messages.length - 1}
              isLoading={isLoading}
              message={m}
              status={status}
            />
          ))}
          <div className="h-1" ref={endRef} />
        </div>
      </div>

      {showJumpToLatest && (
        <div className="pointer-events-none absolute bottom-4 right-4 z-10">
          <button
            type="button"
            onClick={scrollToLatest}
            className="pointer-events-auto rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            Jump to latest
          </button>
        </div>
      )}
    </div>
  );
};
