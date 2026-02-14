"use client";

import { getToolName, type ReasoningUIPart, type UIMessage } from "ai";
import { AnimatePresence, motion } from "motion/react";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import equal from "fast-deep-equal";

import { Streamdown } from "streamdown";
import { cn } from "@/lib/utils";
import {
  CheckCircle,
  ChevronDownIcon,
  ChevronUpIcon,
  Loader2,
  PocketKnife,
  SparklesIcon,
  StopCircle,
} from "lucide-react";
import { SpinnerIcon } from "./icons";

interface ReasoningMessagePartProps {
  part: ReasoningUIPart;
  isReasoning: boolean;
}

type RenderPart = NonNullable<UIMessage["parts"]>[number];

function getPartHash(part: RenderPart): string {
  if (part.type === "text" || part.type === "reasoning") {
    return `${part.type}:${part.text}`;
  }

  if (part.type.startsWith("tool-")) {
    return `${part.type}:${JSON.stringify(part)}`;
  }

  return `${part.type}:${JSON.stringify(part)}`;
}

const MemoizedStreamdown = memo(
  ({ text, hash }: { text: string; hash: string }) => (
    <div data-part-hash={hash}>
      <Streamdown>{text}</Streamdown>
    </div>
  ),
  (prev, next) => prev.hash === next.hash,
);

MemoizedStreamdown.displayName = "MemoizedStreamdown";

export function ReasoningMessagePart({
  part,
  isReasoning,
}: ReasoningMessagePartProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const partHash = useMemo(() => getPartHash(part), [part]);

  const variants = {
    collapsed: {
      height: 0,
      opacity: 0,
      marginTop: 0,
      marginBottom: 0,
    },
    expanded: {
      height: "auto",
      opacity: 1,
      marginTop: "1rem",
      marginBottom: 0,
    },
  };

  const memoizedSetIsExpanded = useCallback((value: boolean) => {
    setIsExpanded(value);
  }, []);

  useEffect(() => {
    memoizedSetIsExpanded(isReasoning);
  }, [isReasoning, memoizedSetIsExpanded]);

  return (
    <div className="flex flex-col">
      {isReasoning ? (
        <div className="flex flex-row gap-2 items-center">
          <div className="font-medium text-sm">Reasoning</div>
          <div className="animate-spin">
            <SpinnerIcon />
          </div>
        </div>
      ) : (
        <div className="flex flex-row gap-2 items-center">
          <div className="font-medium text-sm">Reasoned for a few seconds</div>
          <button
            className={cn(
              "cursor-pointer rounded-full dark:hover:bg-zinc-800 hover:bg-zinc-200",
              {
                "dark:bg-zinc-800 bg-zinc-200": isExpanded,
              },
            )}
            onClick={() => {
              setIsExpanded(!isExpanded);
            }}
          >
            {isExpanded ? (
              <ChevronDownIcon className="h-4 w-4" />
            ) : (
              <ChevronUpIcon className="h-4 w-4" />
            )}
          </button>
        </div>
      )}

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            key="reasoning"
            className="text-sm dark:text-zinc-400 text-zinc-600 flex flex-col gap-4 border-l pl-3 dark:border-zinc-800"
            initial="collapsed"
            animate="expanded"
            exit="collapsed"
            variants={variants}
            transition={{ duration: 0.2, ease: "easeInOut" }}
          >
            <MemoizedStreamdown hash={partHash} text={part.text} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const PurePreviewMessage = ({
  message,
  messageKey,
  isLatestMessage,
  status,
  shouldAnimate,
}: {
  message: UIMessage;
  messageKey: string;
  isLoading: boolean;
  status: "error" | "submitted" | "streaming" | "ready";
  isLatestMessage: boolean;
  shouldAnimate: boolean;
}) => {
  const animateMessage = shouldAnimate && (message.role === "assistant" || message.role === "user");

  return (
    <motion.div
      className="w-full mx-auto px-4 group/message"
      initial={animateMessage ? { y: 5, opacity: 0 } : false}
      animate={{ y: 0, opacity: 1 }}
      data-role={message.role}
    >
      <div
        className={cn(
          "flex gap-4 w-full group-data-[role=user]/message:ml-auto group-data-[role=user]/message:max-w-2xl",
          "group-data-[role=user]/message:w-fit",
        )}
      >
        {message.role === "assistant" && (
          <div className="size-8 flex items-center rounded-full justify-center ring-1 shrink-0 ring-border bg-background">
            <div className="">
              <SparklesIcon size={14} />
            </div>
          </div>
        )}

        <div className="flex flex-col w-full space-y-4">
          {message.parts?.map((part, i) => {
            const partKey = `${messageKey}-part-${part.type}-${i}`;

            switch (part.type) {
              case "text": {
                const partHash = getPartHash(part);

                return (
                  <motion.div
                    initial={animateMessage ? { y: 5, opacity: 0 } : false}
                    animate={{ y: 0, opacity: 1 }}
                    key={partKey}
                    className="flex flex-row gap-2 items-start w-full pb-4"
                  >
                    <div
                      className={cn("flex flex-col gap-4", {
                        "bg-secondary text-secondary-foreground px-3 py-2 rounded-tl-xl rounded-tr-xl rounded-bl-xl":
                          message.role === "user",
                      })}
                    >
                      <MemoizedStreamdown hash={partHash} text={part.text} />
                    </div>
                  </motion.div>
                );
              }
              case "tool-getWeather": {
                const { state } = part;

                return (
                  <motion.div
                    initial={animateMessage ? { y: 5, opacity: 0 } : false}
                    animate={{ y: 0, opacity: 1 }}
                    key={partKey}
                    className="flex flex-col gap-2 p-2 mb-3 text-sm bg-zinc-50 dark:bg-zinc-900 rounded-md border border-zinc-200 dark:border-zinc-800"
                  >
                    <div className="flex-1 flex items-center justify-center">
                      <div className="flex items-center justify-center w-8 h-8 bg-zinc-50 dark:bg-zinc-800 rounded-full">
                        <PocketKnife className="h-4 w-4" />
                      </div>
                      <div className="flex-1">
                        <div className="font-medium flex items-baseline gap-2">
                          {state === "input-streaming" ? "Calling" : "Called"}{" "}
                          <span className="font-mono bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded-md">
                            {getToolName(part)}
                          </span>
                        </div>
                      </div>
                      <div className="w-5 h-5 flex items-center justify-center">
                        {state === "input-streaming" ? (
                          isLatestMessage && status !== "ready" ? (
                            <Loader2 className="animate-spin h-4 w-4 text-zinc-500" />
                          ) : (
                            <StopCircle className="h-4 w-4 text-red-500" />
                          )
                        ) : state === "output-available" ? (
                          <CheckCircle size={14} className="text-green-600" />
                        ) : null}
                      </div>
                    </div>
                  </motion.div>
                );
              }
              case "reasoning":
                return (
                  <ReasoningMessagePart
                    key={partKey}
                    part={part}
                    isReasoning={
                      (message.parts &&
                        status === "streaming" &&
                        i === message.parts.length - 1) ??
                      false
                    }
                  />
                );
              default:
                return null;
            }
          })}
        </div>
      </div>
    </motion.div>
  );
};

export const Message = memo(PurePreviewMessage, (prevProps, nextProps) => {
  if (prevProps.status !== nextProps.status && prevProps.isLatestMessage) {
    return false;
  }

  if (prevProps.isLatestMessage !== nextProps.isLatestMessage) return false;
  if (prevProps.messageKey !== nextProps.messageKey) return false;
  if (prevProps.shouldAnimate !== nextProps.shouldAnimate) return false;
  if (!equal(prevProps.message.parts, nextProps.message.parts)) return false;

  return true;
});
