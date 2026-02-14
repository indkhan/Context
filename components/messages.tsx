import type { UIMessage } from "ai";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo } from "react";
import { Message } from "./message";
import { useScrollToBottom } from "@/lib/hooks/use-scroll-to-bottom";

const OVERSCAN = 8;
const ESTIMATED_MESSAGE_SIZE = 220;

const getMessageKey = (message: UIMessage, index: number) => {
  const metadata = message.metadata as
    | { dbId?: string; uiMessageId?: string | null }
    | undefined;

  return metadata?.uiMessageId || message.id || metadata?.dbId || `message-${index}`;
};

export const Messages = ({
  messages,
  isLoading,
  status,
}: {
  messages: UIMessage[];
  isLoading: boolean;
  status: "error" | "submitted" | "streaming" | "ready";
}) => {
  const [containerRef, endRef] = useScrollToBottom();

  const messageKeys = useMemo(
    () => messages.map((message, index) => getMessageKey(message, index)),
    [messages],
  );

  const rowVirtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => ESTIMATED_MESSAGE_SIZE,
    overscan: OVERSCAN,
    getItemKey: (index) => messageKeys[index] ?? `message-${index}`,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();
  const scrollRectHeight = rowVirtualizer.scrollRect?.height ?? 0;
  const isAtBottom = rowVirtualizer.scrollOffset == null
    ? true
    : rowVirtualizer.scrollOffset + scrollRectHeight >=
      rowVirtualizer.getTotalSize() - 32;

  useEffect(() => {
    if (!messages.length) {
      return;
    }

    if (isAtBottom || isLoading || status === "streaming") {
      const latestIndex = messages.length - 1;
      rowVirtualizer.scrollToIndex(latestIndex, { align: "end" });
    }
  }, [isAtBottom, isLoading, messages.length, rowVirtualizer, status]);

  return (
    <div
      className="flex-1 h-full overflow-y-auto py-8"
      ref={containerRef}
    >
      <div className="max-w-xl mx-auto pt-8 px-0">
        <div
          className="relative w-full"
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
          }}
        >
          {virtualItems.map((virtualRow) => {
            const message = messages[virtualRow.index];
            const messageKey = messageKeys[virtualRow.index] ?? `message-${virtualRow.index}`;
            const isLatestMessage = virtualRow.index === messages.length - 1;

            return (
              <div
                key={virtualRow.key}
                data-index={virtualRow.index}
                ref={rowVirtualizer.measureElement}
                className="absolute top-0 left-0 w-full"
                style={{
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                <Message
                  messageKey={messageKey}
                  isLatestMessage={isLatestMessage}
                  isLoading={isLoading}
                  message={message}
                  status={status}
                  shouldAnimate={isLatestMessage}
                />
              </div>
            );
          })}
        </div>
        <div className="h-1" ref={endRef} />
      </div>
    </div>
  );
};
