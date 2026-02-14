import { modelID, resolveLanguageModel } from "@/ai/providers";
import { weatherTool } from "@/ai/tools";
import { convertToModelMessages, stepCountIs, streamText, UIMessage } from "ai";
import { prisma } from "@/lib/prisma";
import { getOrCreateProfile, getOrCreateUserFromClerk, requireOwnedChat } from "@/lib/server/auth-user";
import { toChatListItem } from "@/lib/server/chat-mappers";
import { generateChatTitleFromMessage } from "@/lib/server/chat-title";
import { decryptString } from "@/lib/server/crypto";
import { extractContentText, serializeParts, toMessageRole } from "@/lib/server/message-utils";
import { postChatRequestSchema } from "@/lib/server/validators";
import { z } from "zod";

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const appUser = await getOrCreateUserFromClerk();
    if (!appUser) {
      return new Response("Unauthorized", { status: 401 });
    }

    const parsed = postChatRequestSchema.parse(await req.json());
    const { chatId, messages, selectedModel } = parsed as {
      chatId?: string;
      messages: UIMessage[];
      selectedModel: modelID;
    };

    const profile = await getOrCreateProfile(appUser.id);
    const chat = chatId
      ? await requireOwnedChat(appUser.id, chatId)
      : await prisma.chat.create({
          data: {
            userId: appUser.id,
            selectedModel,
          },
        });

    const latestUserMessage = [...messages].reverse().find((message) => message.role === "user");

    if (latestUserMessage) {
      await prisma.message.upsert({
        where: { uiMessageId: latestUserMessage.id },
        update: {
          role: toMessageRole(latestUserMessage.role),
          parts: serializeParts(latestUserMessage) as never,
          contentText: extractContentText(latestUserMessage),
          chatId: chat.id,
          updatedAt: new Date(),
        },
        create: {
          uiMessageId: latestUserMessage.id,
          chatId: chat.id,
          role: toMessageRole(latestUserMessage.role),
          parts: serializeParts(latestUserMessage) as never,
          contentText: extractContentText(latestUserMessage),
        },
      });
    }

    const nextTitle =
      chat.title ||
      (latestUserMessage
        ? generateChatTitleFromMessage(extractContentText(latestUserMessage))
        : null);

    const persistedChat = await prisma.chat.update({
      where: { id: chat.id },
      data: {
        selectedModel,
        archived: false,
        title: nextTitle,
        updatedAt: new Date(),
      },
    });

    let userApiKey: string | undefined;
    if (profile.encryptedApiKey) {
      try {
        userApiKey = decryptString(profile.encryptedApiKey);
      } catch (error) {
        console.error("Failed to decrypt user API key", error);
      }
    }

    const result = streamText({
      model: resolveLanguageModel(selectedModel, userApiKey),
      system: profile.defaultSystemPrompt || "You are a helpful assistant.",
      messages: convertToModelMessages(messages),
      stopWhen: stepCountIs(5), // enable multi-step agentic flow
      tools: {
        getWeather: weatherTool,
      },
      experimental_telemetry: {
        isEnabled: false,
      },
    });

    return result.toUIMessageStreamResponse({
      originalMessages: messages,
      sendReasoning: true,
      messageMetadata: ({ part }) => {
        if (part.type === "start") {
          return {
            chatId: chat.id,
            chat: toChatListItem(persistedChat),
          };
        }

        return undefined;
      },
      onFinish: async ({ responseMessage }) => {
        if (responseMessage.role !== "assistant") {
          return;
        }

        await prisma.message.upsert({
          where: { uiMessageId: responseMessage.id },
          update: {
            chatId: chat.id,
            role: toMessageRole(responseMessage.role),
            parts: serializeParts(responseMessage) as never,
            contentText: extractContentText(responseMessage),
            updatedAt: new Date(),
          },
          create: {
            uiMessageId: responseMessage.id,
            chatId: chat.id,
            role: toMessageRole(responseMessage.role),
            parts: serializeParts(responseMessage) as never,
            contentText: extractContentText(responseMessage),
          },
        });

        await prisma.chat.update({
          where: { id: chat.id },
          data: {
            selectedModel,
            archived: false,
            updatedAt: new Date(),
          },
        });
      },
      onError: (error) => {
        if (error instanceof Error && error.message.includes("Rate limit")) {
          return "Rate limit exceeded. Please try again later.";
        }
        console.error(error);
        return "An error occurred.";
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { error: "Invalid request payload", details: error.flatten() },
        { status: 400 },
      );
    }

    if (error instanceof Error && error.message === "CHAT_NOT_FOUND") {
      return Response.json({ error: "Chat not found" }, { status: 404 });
    }

    console.error(error);
    return Response.json({ error: "Failed to process chat request" }, { status: 500 });
  }
}
