import { prisma } from "@/lib/prisma";
import { requireAppUser, requireOwnedChat } from "@/lib/server/auth-user";
import { toChatDetail, toChatListItem } from "@/lib/server/chat-mappers";
import { patchChatRequestSchema } from "@/lib/server/validators";
import type { ChatDetailResponse } from "@/lib/chat-detail";
import { z } from "zod";

type RouteParams = {
  params: Promise<{ chatId: string }>;
};

export async function GET(_: Request, { params }: RouteParams) {
  try {
    const appUser = await requireAppUser();
    const { chatId } = await params;
    const chat = await prisma.chat.findFirst({
      where: { id: chatId, userId: appUser.id },
      include: {
        messages: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        },
      },
    });

    if (!chat) {
      return Response.json({ error: "Chat not found" }, { status: 404 });
    }

    const payload: ChatDetailResponse = { chat: toChatDetail(chat) };
    return Response.json(payload);
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.error(error);
    return Response.json({ error: "Failed to fetch chat" }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: RouteParams) {
  try {
    const appUser = await requireAppUser();
    const { chatId } = await params;
    await requireOwnedChat(appUser.id, chatId);

    const parsed = patchChatRequestSchema.parse(await req.json());
    const now = new Date();

    const updatedChat = await prisma.chat.update({
      where: { id: chatId },
      data:
        parsed.action === "rename"
          ? { title: parsed.title, updatedAt: now }
          : { archived: parsed.action === "archive", updatedAt: now },
    });

    return Response.json({ chat: toChatListItem(updatedChat) });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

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
    return Response.json({ error: "Failed to update chat" }, { status: 500 });
  }
}

export async function DELETE(_: Request, { params }: RouteParams) {
  try {
    const appUser = await requireAppUser();
    const { chatId } = await params;
    await requireOwnedChat(appUser.id, chatId);
    await prisma.chat.delete({
      where: { id: chatId },
    });

    return Response.json({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (error instanceof Error && error.message === "CHAT_NOT_FOUND") {
      return Response.json({ error: "Chat not found" }, { status: 404 });
    }

    console.error(error);
    return Response.json({ error: "Failed to delete chat" }, { status: 500 });
  }
}
