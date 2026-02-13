import { prisma } from "@/lib/prisma";
import type { Chat, Profile, User } from "@prisma/client";
import { auth, currentUser } from "@clerk/nextjs/server";
import { defaultModel } from "@/ai/providers";

export type AppUser = User;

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

export async function requireOwnedChat(
  userId: string,
  chatId: string,
): Promise<Chat> {
  const chat = await prisma.chat.findFirst({
    where: { id: chatId, userId },
  });

  if (!chat) {
    throw new Error("CHAT_NOT_FOUND");
  }

  return chat;
}

export async function getOrCreateProfile(userId: string): Promise<Profile> {
  return prisma.profile.upsert({
    where: { userId },
    create: {
      userId,
      defaultModel,
    },
    update: {},
  });
}
