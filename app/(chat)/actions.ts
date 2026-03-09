"use server";

import { put } from "@vercel/blob";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { cookies } from "next/headers";
import type { VisibilityType } from "@/components/visibility-selector";
import { titlePrompt } from "@/lib/ai/prompts";
import { getTitleModel } from "@/lib/ai/providers";
import { deleteMessagesByChatIdAfterTimestamp, getMessageById, updateChatVisibilityById, updateProfile as updateProfileQuery } from "@/lib/db/queries";
import { getTextFromMessage } from "@/lib/utils";
import type { ChatMessage } from "@/lib/types";
import { auth } from "../(auth)/auth";

export async function saveChatModelAsCookie(model: string) {
  const cookieStore = await cookies();
  cookieStore.set("chat-model", model);
}

export async function generateTitleFromUserMessage({
  message,
}: {
  message: ChatMessage;
}) {
  const model = getTitleModel();
  const text = getTextFromMessage(message);
  const response = await model.invoke([
    new SystemMessage(titlePrompt),
    new HumanMessage(text),
  ]);
  const content = typeof response.content === "string" ? response.content : "";
  return content
    .replace(/^[#*"\s]+/, "")
    .replace(/["]+$/, "")
    .trim();
}

export async function deleteTrailingMessages({ id }: { id: string }) {
  const [message] = await getMessageById({ id });

  await deleteMessagesByChatIdAfterTimestamp({
    chatId: message.chatId,
    timestamp: message.createdAt,
  });
}

export async function updateChatVisibility({
  chatId,
  visibility,
}: {
  chatId: string;
  visibility: VisibilityType;
}) {
  await updateChatVisibilityById({ chatId, visibility });
}

export const updateProfile = async (formData: FormData) => {
  const session = await auth();

  if (!session || !session.user || !session.user.id) {
    throw new Error("Unauthorized");
  }

  const name = formData.get("name") as string;
  const imageField = formData.get("image");
  let image = "";

  if (imageField instanceof File && imageField.size > 0) {
    const blob = await put(imageField.name, imageField, {
      access: "private" as any,
      addRandomSuffix: true,
    });
    image = blob.url;
  } else if (typeof imageField === "string") {
    image = imageField;
  }

  const updateData: { name?: string; image?: string } = {};
  if (name) updateData.name = name;
  if (image) updateData.image = image;

  await updateProfileQuery(session.user.id, updateData);
  
  return { name, image };
};
