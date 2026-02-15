import type { UIMessage } from "ai";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useMemo } from "react";
import { Message } from "./message";
import { useScrollToBottom } from "@/lib/hooks/use-scroll-to-bottom";

const VIRTUALIZATION_THRESHOLD = 40;
const OVERSCAN = 8;
const ESTIMATED_MESSAGE_SIZE = 220;

type MessageMetadata = {
  dbId?: string;
  uiMessageId?: string | null;
};

function getMessageStableKey(message: UIMessage, index: number): string {
  const metadata = (message.metadata ?? {}) as MessageMetadata;
  return metadata.uiMessageId || message.id || metadata.dbId || `message-${index}`;
}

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
  const shouldVirtualize = messages.length >= VIRTUALIZATION_THRESHOLD;
  const messageKeys = useMemo(
    () => messages.map((message, index) => getMessageStableKey(message, index)),
    [messages],
  );

  const { containerRef, endRef, showJumpToLatest, scrollToLatest } =
    useScrollToBottom({
      status,
      scrollTrigger,
      mode: shouldVirtualize ? "virtualized" : "list",
    });

  const rowVirtualizer = useVirtualizer({
    count: shouldVirtualize ? messages.length : 0,
    getScrollElement: () => containerRef.current,
    estimateSize: () => ESTIMATED_MESSAGE_SIZE,
    overscan: OVERSCAN,
    getItemKey: (index) => messageKeys[index] ?? `message-${index}`,
  });

  const virtualItems = shouldVirtualize ? rowVirtualizer.getVirtualItems() : [];

  return (
    <div className="relative flex-1 min-h-0">
      <div
        className="flex-1 h-full overflow-y-auto py-8"
        ref={containerRef}
      >
        <div className="max-w-xl mx-auto pt-8">
          {shouldVirtualize ? (
            <div
              className="relative w-full"
              style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
            >
              {virtualItems.map((virtualRow) => {
                const message = messages[virtualRow.index];
                const messageKey =
                  messageKeys[virtualRow.index] ?? `message-${virtualRow.index}`;
                const isLatestMessage = virtualRow.index === messages.length - 1;

                return (
                  <div
                    key={virtualRow.key}
                    data-index={virtualRow.index}
                    ref={rowVirtualizer.measureElement}
                    className="absolute top-0 left-0 w-full pb-4"
                    style={{ transform: `translateY(${virtualRow.start}px)` }}
                  >
                    <Message
                      messageKey={messageKey}
                      shouldAnimate={isLatestMessage}
                      isLatestMessage={isLatestMessage}
                      isLoading={isLoading}
                      message={message}
                      status={status}
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((message, index) => {
                const messageKey = messageKeys[index] ?? `message-${index}`;
                const isLatestMessage = index === messages.length - 1;

                return (
                  <Message
                    key={messageKey}
                    messageKey={messageKey}
                    shouldAnimate={isLatestMessage}
                    isLatestMessage={isLatestMessage}
                    isLoading={isLoading}
                    message={message}
                    status={status}
                  />
                );
              })}
            </div>
          )}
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
