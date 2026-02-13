import { defaultModel } from "@/ai/providers";
import { prisma } from "@/lib/prisma";
import { auth, currentUser } from "@clerk/nextjs/server";

type AppUser = {
  id: string;
  clerkUserId: string;
  email: string | null;
  name: string | null;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type ProfileRecord = {
  id: string;
  userId: string;
  defaultModel: string;
  defaultTheme: "system" | "light" | "dark";
  defaultSystemPrompt: string | null;
  encryptedApiKey: string | null;
  apiKeyLast4: string | null;
  apiKeyProvider: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export async function getOrCreateUserFromClerk(): Promise<AppUser | null> {
  const { userId: clerkUserId } = await auth();
  if (!clerkUserId) {
    return null;
  }

  const clerk = await currentUser();
  const primaryEmail =
    clerk?.emailAddresses.find(
      (email) => email.id === clerk.primaryEmailAddressId,
    )?.emailAddress ??
    clerk?.emailAddresses[0]?.emailAddress ??
    null;

  return prisma.user.upsert({
    where: { clerkUserId },
    create: {
      clerkUserId,
      email: primaryEmail,
      name: clerk?.fullName ?? null,
      imageUrl: clerk?.imageUrl ?? null,
    },
    update: {
      email: primaryEmail,
      name: clerk?.fullName ?? null,
      imageUrl: clerk?.imageUrl ?? null,
    },
  });
}

export async function requireAppUser(): Promise<AppUser> {
  const user = await getOrCreateUserFromClerk();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function requireOwnedChat(userId: string, chatId: string) {
  const chat = await prisma.chat.findFirst({
    where: { id: chatId, userId },
  });

  if (!chat) {
    throw new Error("CHAT_NOT_FOUND");
  }

  return chat;
}

export async function getOrCreateProfile(
  userId: string,
): Promise<ProfileRecord> {
  return prisma.profile.upsert({
    where: { userId },
    create: {
      userId,
      defaultModel,
    },
    update: {},
  });
}
