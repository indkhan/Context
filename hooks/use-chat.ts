"use client";

import { useCallback, useRef, useState } from "react";
import type { ChatMessage, ChatStatus, MessagePart, TextPart, UseChatReturn } from "@/lib/types";
import { generateUUID, fetchWithErrorHandlers } from "@/lib/utils";

type UseChatOptions = {
  id: string;
  messages?: ChatMessage[];
  generateId?: () => string;
  onData?: (part: MessagePart) => void;
  onFinish?: (messages: ChatMessage[]) => void;
  onError?: (error: Error) => void;
  body?: Record<string, any>;
};

export function useChat({
  id,
  messages: initialMessages = [],
  generateId = generateUUID,
  onData,
  onFinish,
  onError,
  body,
}: UseChatOptions): UseChatReturn & {
  messages: ChatMessage[];
  setMessages: (msgs: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => void;
  sendMessage: (msg: { role: "user"; parts: MessagePart[]; id?: string }) => void;
  status: ChatStatus;
  stop: () => void;
  regenerate: () => void;
  resumeStream: () => void;
  addToolApprovalResponse: (opts: { toolCallId?: string; id?: string; approved: boolean; reason?: string }) => void;
} {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [status, setStatus] = useState<ChatStatus>("idle");
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);

  const updateMessages = useCallback((updater: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => {
    setMessages((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      messagesRef.current = next;
      return next;
    });
  }, []);

  const processStream = useCallback(async (
    apiBody: Record<string, any>,
    currentMessages: ChatMessage[],
  ) => {
    setStatus("submitted");

    try {
      const response = await fetchWithErrorHandlers("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...apiBody, ...body }),
        signal: abortRef.current?.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error("Stream request failed");
      }

      setStatus("streaming");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      // Build streaming assistant message
      const assistantId = generateId();
      const streamingMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        parts: [],
        metadata: { createdAt: new Date().toISOString() },
      };

      const allMessages = [...currentMessages, streamingMsg];
      updateMessages(allMessages);

      let currentTextPart: TextPart | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;

          let event: any;
          try {
            event = JSON.parse(jsonStr);
          } catch {
            continue;
          }

          const { type, data } = event;

          if (type === "data-text") {
            if (!currentTextPart) {
              currentTextPart = { type: "text", text: "" };
              streamingMsg.parts.push(currentTextPart);
            }
            currentTextPart.text += data;
            updateMessages([...currentMessages, { ...streamingMsg, parts: [...streamingMsg.parts] }]);
          } else if (type === "data-tool-call") {
            currentTextPart = null;
            const invocationPart: MessagePart = {
              type: "tool-invocation",
              toolCallId: data.id,
              toolName: data.name,
              args: data.args,
              state: "call",
            };
            streamingMsg.parts.push(invocationPart);
            updateMessages([...currentMessages, { ...streamingMsg, parts: [...streamingMsg.parts] }]);
          } else if (type === "data-tool-result") {
            const idx = streamingMsg.parts.findIndex(
              (p) => p.type === "tool-invocation" && (p as any).toolCallId === data.id
            );
            if (idx !== -1) {
              const part = streamingMsg.parts[idx] as MessagePart & { state: string; result?: any };
              streamingMsg.parts[idx] = { ...part, state: "result", result: data.result } as MessagePart;
              updateMessages([...currentMessages, { ...streamingMsg, parts: [...streamingMsg.parts] }]);
            }
          } else if (type === "data-done") {
            // Stream finished
          } else if (type.startsWith("data-")) {
            onData?.(event as MessagePart);
          }
        }
      }

      setStatus("idle");
      const finalMessages = messagesRef.current;
      onFinish?.(finalMessages);
    } catch (error: any) {
      if (error?.name === "AbortError") {
        setStatus("idle");
        return;
      }
      setStatus("error");
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  }, [id, body, generateId, onData, onFinish, onError, updateMessages]);

  const sendMessage = useCallback((msg: { role: "user"; parts: MessagePart[]; id?: string }) => {
    abortRef.current = new AbortController();
    const msgWithId: ChatMessage = {
      id: msg.id ?? generateId(),
      role: "user",
      parts: msg.parts,
      metadata: { createdAt: new Date().toISOString() },
    };
    const updatedMessages = [...messagesRef.current, msgWithId];
    updateMessages(updatedMessages);
    // Pass full updated messages (including user msg) so it stays visible during streaming
    processStream({ message: msgWithId }, updatedMessages);
  }, [generateId, processStream, updateMessages]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setStatus("idle");
  }, []);

  const regenerate = useCallback(() => {
    const currentMessages = messagesRef.current;
    const lastUserMsgIdx = [...currentMessages].reverse().findIndex((m) => m.role === "user");
    if (lastUserMsgIdx === -1) return;
    const idx = currentMessages.length - 1 - lastUserMsgIdx;
    const userMsg = currentMessages[idx];
    const prevMessages = currentMessages.slice(0, idx);
    updateMessages([...prevMessages, userMsg]);
    abortRef.current = new AbortController();
    processStream({ message: userMsg }, prevMessages);
  }, [processStream, updateMessages]);

  const resumeStream = useCallback(() => {
    // No-op for now - stream resumption not supported without Redis/SSE reconnect
  }, []);

  const addToolApprovalResponse = useCallback(({ toolCallId, id, approved }: { toolCallId?: string; id?: string; approved: boolean; reason?: string }) => {
    const resolvedId = toolCallId ?? id;
    updateMessages((prev) => {
      return prev.map((msg) => ({
        ...msg,
        parts: msg.parts.map((part) => {
          if (part.type === "tool-invocation" && (part as any).toolCallId === resolvedId) {
            return { ...part, state: approved ? "approval-responded" : "output-denied", approval: { approved } };
          }
          return part;
        }),
      }));
    });
  }, [updateMessages]);

  return {
    messages,
    setMessages: updateMessages,
    sendMessage,
    status,
    stop,
    regenerate,
    resumeStream,
    addToolApprovalResponse,
  };
}
