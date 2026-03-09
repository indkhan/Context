import { geolocation, ipAddress } from "@vercel/functions";
import { AIMessage, HumanMessage, SystemMessage, ToolMessage, type BaseMessage } from "@langchain/core/messages";
import type { DynamicStructuredTool } from "@langchain/core/tools";
import { checkBotId } from "botid/server";
import { auth, type UserType } from "@/app/(auth)/auth";
import { entitlementsByUserType } from "@/lib/ai/entitlements";
import { allowedModelIds } from "@/lib/ai/models";
import { type RequestHints, systemPrompt } from "@/lib/ai/prompts";
import { getLanguageModel } from "@/lib/ai/providers";
import { DataStreamWriter, createStreamResponse } from "@/lib/ai/stream";
import { createDocument } from "@/lib/ai/tools/create-document";
import { getWeatherTool } from "@/lib/ai/tools/get-weather";
import { requestSuggestions } from "@/lib/ai/tools/request-suggestions";
import { updateDocument } from "@/lib/ai/tools/update-document";
import {
  deleteChatById,
  getChatById,
  getMessageCountByUserId,
  getMessagesByChatId,
  saveChat,
  saveMessages,
  updateChatTitleById,
  updateMessage,
} from "@/lib/db/queries";
import type { DBMessage } from "@/lib/db/schema";
import { ChatbotError } from "@/lib/errors";
import { checkIpRateLimit } from "@/lib/ratelimit";
import type { ChatMessage, MessagePart, TextPart, ToolInvocationPart } from "@/lib/types";
import { convertToUIMessages, generateUUID } from "@/lib/utils";
import { generateTitleFromUserMessage } from "../../actions";
import { type PostRequestBody, postRequestBodySchema } from "./schema";

export const maxDuration = 60;

function convertToLangChainMessages(messages: ChatMessage[]): BaseMessage[] {
  const result: BaseMessage[] = [];
  for (const msg of messages) {
    if (msg.role === "user") {
      const textParts = msg.parts.filter((p): p is TextPart => p.type === "text");
      const text = textParts.map((p) => p.text).join("");
      result.push(new HumanMessage(text));
    } else if (msg.role === "assistant") {
      const textParts = msg.parts.filter((p): p is TextPart => p.type === "text");
      const text = textParts.map((p) => p.text).join("");
      const toolParts = msg.parts.filter((p): p is ToolInvocationPart => p.type === "tool-invocation");

      if (toolParts.length > 0) {
        const toolCalls = toolParts.map((p) => ({
          id: p.toolCallId,
          name: p.toolName,
          args: p.args,
          type: "tool_call" as const,
        }));
        result.push(new AIMessage({ content: text, tool_calls: toolCalls }));
        for (const tp of toolParts) {
          if (tp.state === "result" && tp.result !== undefined) {
            result.push(new ToolMessage({
              content: JSON.stringify(tp.result),
              tool_call_id: tp.toolCallId,
            }));
          }
        }
      } else {
        result.push(new AIMessage(text));
      }
    }
  }
  return result;
}

export async function POST(request: Request) {
  let requestBody: PostRequestBody;

  try {
    const json = await request.json();
    requestBody = postRequestBodySchema.parse(json);
  } catch (_) {
    return new ChatbotError("bad_request:api").toResponse();
  }

  try {
    const { id, message, messages, selectedChatModel, selectedVisibilityType } = requestBody;

    const [botResult, session] = await Promise.all([checkBotId(), auth()]);

    if (botResult.isBot) return new ChatbotError("unauthorized:chat").toResponse();
    if (!session?.user) return new ChatbotError("unauthorized:chat").toResponse();
    if (!allowedModelIds.has(selectedChatModel)) return new ChatbotError("bad_request:api").toResponse();

    await checkIpRateLimit(ipAddress(request));

    const userType: UserType = session.user.type;
    const messageCount = await getMessageCountByUserId({ id: session.user.id, differenceInHours: 1 });

    if (messageCount > entitlementsByUserType[userType].maxMessagesPerHour) {
      return new ChatbotError("rate_limit:chat").toResponse();
    }

    const isToolApprovalFlow = Boolean(messages);

    const chat = await getChatById({ id });
    let messagesFromDb: DBMessage[] = [];
    let titlePromise: Promise<string> | null = null;

    if (chat) {
      if (chat.userId !== session.user.id) return new ChatbotError("forbidden:chat").toResponse();
      if (!isToolApprovalFlow) {
        messagesFromDb = await getMessagesByChatId({ id });
      }
    } else if (message?.role === "user") {
      await saveChat({ id, userId: session.user.id, title: "New chat", visibility: selectedVisibilityType });
      titlePromise = generateTitleFromUserMessage({ message: message as ChatMessage });
    }

    const uiMessages = isToolApprovalFlow
      ? (messages as ChatMessage[])
      : [...convertToUIMessages(messagesFromDb), message as ChatMessage];

    const { longitude, latitude, city, country } = geolocation(request);
    const requestHints: RequestHints = { longitude, latitude, city, country };

    if (message?.role === "user") {
      await saveMessages({
        messages: [{
          chatId: id,
          id: message.id,
          role: "user",
          parts: message.parts,
          attachments: [],
          createdAt: new Date(),
        }],
      });
    }

    const model = getLanguageModel(selectedChatModel);

    return createStreamResponse(async (dataStream) => {
      const activeTools: DynamicStructuredTool[] = [
        getWeatherTool,
        createDocument({ session, dataStream }),
        updateDocument({ session, dataStream }),
        requestSuggestions({ session, dataStream }),
      ];

      const modelWithTools = model.bindTools(activeTools);
      const systemMsg = systemPrompt({ selectedChatModel, requestHints });
      const lcMessages = convertToLangChainMessages(uiMessages);
      const allMessages: BaseMessage[] = [new SystemMessage(systemMsg), ...lcMessages];

      const assistantMessages: ChatMessage[] = [];
      let currentMessages = allMessages;
      const MAX_STEPS = 5;

      for (let step = 0; step < MAX_STEPS; step++) {
        let textContent = "";
        const toolCalls: Array<{ id: string; name: string; args: any }> = [];
        const msgId = generateUUID();

        const stream = await modelWithTools.stream(currentMessages);
        for await (const chunk of stream) {
          const text = typeof chunk.content === "string" ? chunk.content : "";
          if (text) {
            textContent += text;
            dataStream.write({ type: "data-text", data: text, transient: true });
          }
          if (chunk.tool_calls) {
            for (const tc of chunk.tool_calls) {
              if (tc.id && tc.name) toolCalls.push({ id: tc.id, name: tc.name, args: tc.args ?? {} });
            }
          }
        }

        const parts: MessagePart[] = [];
        if (textContent) parts.push({ type: "text", text: textContent });

        if (toolCalls.length === 0) {
          const assistantMsg: ChatMessage = {
            id: msgId,
            role: "assistant",
            parts,
            metadata: { createdAt: new Date().toISOString() },
          };
          assistantMessages.push(assistantMsg);
          currentMessages = [...currentMessages, new AIMessage(textContent)];
          break;
        }

        // Execute tool calls
        const toolResults: Array<{ id: string; name: string; result: any }> = [];
        for (const tc of toolCalls) {
          const tool = activeTools.find((t) => t.name === tc.name);
          if (!tool) continue;

          dataStream.write({ type: "data-tool-call", data: { id: tc.id, name: tc.name, args: tc.args }, transient: true });

          try {
            const resultStr = await tool.invoke(tc.args);
            let result: any;
            try { result = JSON.parse(resultStr); } catch { result = resultStr; }
            toolResults.push({ id: tc.id, name: tc.name, result });
            dataStream.write({ type: "data-tool-result", data: { id: tc.id, name: tc.name, result }, transient: true });
          } catch (err) {
            const result = { error: String(err) };
            toolResults.push({ id: tc.id, name: tc.name, result });
            dataStream.write({ type: "data-tool-result", data: { id: tc.id, name: tc.name, result }, transient: true });
          }
        }

        for (const tc of toolCalls) {
          const tr = toolResults.find((r) => r.id === tc.id);
          const part: ToolInvocationPart = {
            type: "tool-invocation",
            toolCallId: tc.id,
            toolName: tc.name,
            args: tc.args,
            state: tr ? "result" : "call",
            result: tr?.result,
          };
          parts.push(part);
        }

        const assistantMsg: ChatMessage = {
          id: msgId,
          role: "assistant",
          parts,
          metadata: { createdAt: new Date().toISOString() },
        };
        assistantMessages.push(assistantMsg);

        currentMessages = [
          ...currentMessages,
          new AIMessage({ content: textContent, tool_calls: toolCalls.map((tc) => ({ id: tc.id, name: tc.name, args: tc.args, type: "tool_call" as const })) }),
          ...toolResults.map((tr) => new ToolMessage({ content: JSON.stringify(tr.result), tool_call_id: tr.id })),
        ];
      }

      // Handle title
      if (titlePromise) {
        const title = await titlePromise;
        dataStream.write({ type: "data-chat-title", data: title, transient: true });
        updateChatTitleById({ chatId: id, title });
      }

      // Save messages
      if (isToolApprovalFlow) {
        for (const finishedMsg of assistantMessages) {
          const existingMsg = uiMessages.find((m) => m.id === finishedMsg.id);
          if (existingMsg) {
            await updateMessage({ id: finishedMsg.id, parts: finishedMsg.parts as any });
          } else {
            await saveMessages({
              messages: [{
                id: finishedMsg.id,
                role: finishedMsg.role,
                parts: finishedMsg.parts as any,
                createdAt: new Date(),
                attachments: [] as any,
                chatId: id,
              }],
            });
          }
        }
      } else if (assistantMessages.length > 0) {
        await saveMessages({
          messages: assistantMessages.map((m) => ({
            id: m.id,
            role: m.role,
            parts: m.parts as any,
            createdAt: new Date(),
            attachments: [] as any,
            chatId: id,
          })),
        });
      }

      dataStream.write({ type: "data-done", data: "stop", transient: true });
    });
  } catch (error) {
    if (error instanceof ChatbotError) return error.toResponse();
    console.error("Unhandled error in chat API:", error);
    return new ChatbotError("offline:chat").toResponse();
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) return new ChatbotError("bad_request:api").toResponse();

  const session = await auth();
  if (!session?.user) return new ChatbotError("unauthorized:chat").toResponse();

  const chat = await getChatById({ id });
  if (chat?.userId !== session.user.id) return new ChatbotError("forbidden:chat").toResponse();

  const deletedChat = await deleteChatById({ id });
  return Response.json(deletedChat, { status: 200 });
}
