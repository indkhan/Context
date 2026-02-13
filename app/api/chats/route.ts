import { defaultModel } from "@/ai/providers";
import { prisma } from "@/lib/prisma";
import { getOrCreateProfile, getOrCreateUserFromClerk } from "@/lib/server/auth-user";
import { toChatListItem } from "@/lib/server/chat-mappers";
import { createChatRequestSchema } from "@/lib/server/validators";
import { z } from "zod";

export async function GET() {
  const appUser = await getOrCreateUserFromClerk();
  if (!appUser) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const chats = await prisma.chat.findMany({
    where: { userId: appUser.id },
    orderBy: { updatedAt: "desc" },
  });

  const isActiveChat = (chat: { archived: boolean }) => !chat.archived;
  const isArchivedChat = (chat: { archived: boolean }) => chat.archived;

  return Response.json({
    active: chats.filter(isActiveChat).map(toChatListItem),
    archived: chats.filter(isArchivedChat).map(toChatListItem),
  });
}

export async function POST(req: Request) {
  try {
    const appUser = await getOrCreateUserFromClerk();
    if (!appUser) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const payload = await req.json().catch(() => ({}));
    const parsed = createChatRequestSchema.parse(payload);
    const profile = await getOrCreateProfile(appUser.id);

    const chat = await prisma.chat.create({
      data: {
        userId: appUser.id,
        selectedModel: parsed.selectedModel ?? (profile.defaultModel || defaultModel),
      },
    });

    return Response.json({ chat: toChatListItem(chat) }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { error: "Invalid request payload", details: error.flatten() },
        { status: 400 },
      );
    }

    console.error(error);
    return Response.json({ error: "Failed to create chat" }, { status: 500 });
  }
}
