import "server-only";
import { Prisma } from "@prisma/client";
import { ChatbotError } from "../errors";
import { generateUUID } from "../utils";
import prisma from "./prisma";
import { generateHashedPassword } from "./utils";
import type {
  User,
  Chat,
  DBMessage,
  Document,
  Suggestion,
  Stream,
  Vote,
} from "./schema";

export async function getUser(email: string): Promise<User[]> {
  try {
    return await prisma.user.findMany({ where: { email } });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to get user by email",
    );
  }
}

export async function getUserById(id: string): Promise<User | null> {
  try {
    return await prisma.user.findUnique({ where: { id } });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to get user by id",
    );
  }
}

export async function createUser(email: string, password: string) {
  const hashedPassword = generateHashedPassword(password);
  try {
    return await prisma.user.create({
      data: { email, password: hashedPassword },
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError("bad_request:database", "Failed to create user");
  }
}

export async function createGuestUser() {
  const email = `guest-${Date.now()}`;
  const password = generateHashedPassword(generateUUID());
  try {
    const user = await prisma.user.create({
      data: { email, password },
      select: { id: true, email: true },
    });
    return [user];
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to create guest user",
    );
  }
}

export async function saveChat({
  id,
  userId,
  title,
  visibility,
}: {
  id: string;
  userId: string;
  title: string;
  visibility: string;
}) {
  try {
    return await prisma.chat.create({
      data: {
        id,
        userId,
        title,
        visibility,
        createdAt: new Date(),
      },
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError("bad_request:database", "Failed to save chat");
  }
}

export async function deleteChatById({ id }: { id: string }) {
  try {
    return await prisma.chat.delete({ where: { id } });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to delete chat by id",
    );
  }
}

export async function deleteAllChatsByUserId({ userId }: { userId: string }) {
  try {
    const { count } = await prisma.chat.deleteMany({ where: { userId } });
    return { deletedCount: count };
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to delete all chats by user id",
    );
  }
}

export async function getChatsByUserId({
  id,
  limit,
  startingAfter,
  endingBefore,
}: {
  id: string;
  limit: number;
  startingAfter: string | null;
  endingBefore: string | null;
}) {
  try {
    let where: Prisma.ChatWhereInput = { userId: id };

    if (startingAfter) {
      const selectedChat = await prisma.chat.findUnique({
        where: { id: startingAfter },
        select: { createdAt: true },
      });
      if (!selectedChat)
        throw new ChatbotError(
          "not_found:database",
          `Chat with id ${startingAfter} not found`,
        );
      where = { ...where, createdAt: { gt: selectedChat.createdAt } };
    } else if (endingBefore) {
      const selectedChat = await prisma.chat.findUnique({
        where: { id: endingBefore },
        select: { createdAt: true },
      });
      if (!selectedChat)
        throw new ChatbotError(
          "not_found:database",
          `Chat with id ${endingBefore} not found`,
        );
      where = { ...where, createdAt: { lt: selectedChat.createdAt } };
    }

    const chats = await prisma.chat.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit + 1,
    });

    const hasMore = chats.length > limit;
    const resultChats = hasMore ? chats.slice(0, limit) : chats;

    return {
      chats: resultChats,
      hasMore,
    };
  } catch (error) {
    if (error instanceof ChatbotError) throw error;
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to get chats by user id",
    );
  }
}

export async function getChatById({ id }: { id: string }) {
  try {
    return await prisma.chat.findUnique({ where: { id } });
  } catch (error) {
    console.error(error);
    throw new ChatbotError("bad_request:database", "Failed to get chat by id");
  }
}

export async function saveMessages({ messages }: { messages: any[] }) {
  try {
    return await prisma.message.createMany({ data: messages as any });
  } catch (error) {
    console.error(error);
    throw new ChatbotError("bad_request:database", "Failed to save messages");
  }
}

export async function updateMessage({
  id,
  parts,
}: {
  id: string;
  parts: any;
}) {
  try {
    return await prisma.message.update({
      where: { id },
      data: { parts: parts as any },
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError("bad_request:database", "Failed to update message");
  }
}

export async function getMessagesByChatId({ id }: { id: string }) {
  try {
    return await prisma.message.findMany({
      where: { chatId: id },
      orderBy: { createdAt: "asc" },
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to get messages by chat id",
    );
  }
}

export async function voteMessage({
  chatId,
  messageId,
  type,
}: {
  chatId: string;
  messageId: string;
  type: "up" | "down";
}) {
  try {
    const isUpvoted = type === "up";
    return await prisma.vote.upsert({
      where: { chatId_messageId: { chatId, messageId } },
      update: { isUpvoted },
      create: { chatId, messageId, isUpvoted },
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError("bad_request:database", "Failed to vote message");
  }
}

export async function getVotesByChatId({ id }: { id: string }) {
  try {
    return await prisma.vote.findMany({ where: { chatId: id } });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to get votes by chat id",
    );
  }
}

export async function saveDocument({
  id,
  title,
  kind,
  content,
  userId,
}: {
  id: string;
  title: string;
  kind: "text" | "code" | "image" | "sheet";
  content: string;
  userId: string;
}) {
  try {
    const doc = await prisma.document.create({
      data: {
        id,
        title,
        kind,
        content,
        userId,
        createdAt: new Date(),
      },
    });
    return [doc];
  } catch (error) {
    console.error(error);
    throw new ChatbotError("bad_request:database", "Failed to save document");
  }
}

export async function getDocumentsById({ id }: { id: string }) {
  try {
    return await prisma.document.findMany({
      where: { id },
      orderBy: { createdAt: "asc" },
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to get documents by id",
    );
  }
}

export async function getDocumentById({ id }: { id: string }) {
  try {
    return await prisma.document.findFirst({
      where: { id },
      orderBy: { createdAt: "desc" },
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to get document by id",
    );
  }
}

export async function deleteDocumentsByIdAfterTimestamp({
  id,
  timestamp,
}: {
  id: string;
  timestamp: Date;
}) {
  try {
    const documentsToDelete = await prisma.document.findMany({
      where: {
        id,
        createdAt: { gt: timestamp },
      },
    });

    await prisma.document.deleteMany({
      where: {
        id,
        createdAt: { gt: timestamp },
      },
    });

    return documentsToDelete;
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to delete documents by id after timestamp",
    );
  }
}

export async function saveSuggestions({
  suggestions,
}: {
  suggestions: Suggestion[];
}) {
  try {
    return await prisma.suggestion.createMany({ data: suggestions });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to save suggestions",
    );
  }
}

export async function getSuggestionsByDocumentId({
  documentId,
}: {
  documentId: string;
}) {
  try {
    return await prisma.suggestion.findMany({ where: { documentId } });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to get suggestions by document id",
    );
  }
}

export async function getMessageById({ id }: { id: string }) {
  try {
    const msg = await prisma.message.findUnique({ where: { id } });
    return msg ? [msg] : [];
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to get message by id",
    );
  }
}

export async function deleteMessagesByChatIdAfterTimestamp({
  chatId,
  timestamp,
}: {
  chatId: string;
  timestamp: Date;
}) {
  try {
    await prisma.message.deleteMany({
      where: {
        chatId,
        createdAt: { gte: timestamp },
      },
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to delete messages by chat id after timestamp",
    );
  }
}

export async function updateChatVisibilityById({
  chatId,
  visibility,
}: {
  chatId: string;
  visibility: "private" | "public";
}) {
  try {
    return await prisma.chat.update({
      where: { id: chatId },
      data: { visibility },
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to update chat visibility by id",
    );
  }
}

export async function updateChatTitleById({
  chatId,
  title,
}: {
  chatId: string;
  title: string;
}) {
  try {
    return await prisma.chat.update({
      where: { id: chatId },
      data: { title },
    });
  } catch (error) {
    console.error(error);
    return;
  }
}

export async function getMessageCountByUserId({
  id,
  differenceInHours,
}: {
  id: string;
  differenceInHours: number;
}) {
  try {
    const twentyFourHoursAgo = new Date(
      Date.now() - differenceInHours * 60 * 60 * 1000,
    );

    return await prisma.message.count({
      where: {
        role: "user",
        createdAt: { gte: twentyFourHoursAgo },
        chat: {
          userId: id,
        },
      },
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to get message count by user id",
    );
  }
}

export async function createStreamId({
  streamId,
  chatId,
}: {
  streamId: string;
  chatId: string;
}) {
  try {
    await prisma.stream.create({
      data: {
        id: streamId,
        chatId,
        createdAt: new Date(),
      },
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to create stream id",
    );
  }
}

export async function getStreamIdsByChatId({ chatId }: { chatId: string }) {
  try {
    const streams = await prisma.stream.findMany({
      where: { chatId },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    return streams.map((s) => s.id);
  } catch (error) {
    console.error(error);
    throw new ChatbotError(
      "bad_request:database",
      "Failed to get stream ids by chat id",
    );
  }
}
export async function updateProfile(
  userId: string,
  data: { name?: string; image?: string }
) {
  try {
    return await prisma.user.update({
      where: { id: userId },
      data,
    });
  } catch (error) {
    console.error(error);
    throw new ChatbotError("bad_request:database", "Failed to update profile");
  }
}
