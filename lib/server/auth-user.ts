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

function asStringOrNull(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getSessionClaim(sessionClaims: unknown, key: string): unknown {
  if (!sessionClaims || typeof sessionClaims !== "object") {
    return undefined;
  }

  return (sessionClaims as Record<string, unknown>)[key];
}

function getEmailFromSessionClaims(sessionClaims: unknown): string | null {
  const directEmail =
    asStringOrNull(getSessionClaim(sessionClaims, "email")) ??
    asStringOrNull(getSessionClaim(sessionClaims, "primary_email_address")) ??
    asStringOrNull(getSessionClaim(sessionClaims, "email_address"));

  if (directEmail) {
    return directEmail;
  }

  const emailAddresses = getSessionClaim(sessionClaims, "email_addresses");
  if (!Array.isArray(emailAddresses)) {
    return null;
  }

  for (const entry of emailAddresses) {
    if (!entry || typeof entry !== "object") {
      continue;
    }

    const email = asStringOrNull(
      (entry as Record<string, unknown>).emailAddress ??
        (entry as Record<string, unknown>).email_address,
    );

    if (email) {
      return email;
    }
  }

  return null;
}

function getNameFromSessionClaims(sessionClaims: unknown): string | null {
  const directName =
    asStringOrNull(getSessionClaim(sessionClaims, "full_name")) ??
    asStringOrNull(getSessionClaim(sessionClaims, "name"));

  if (directName) {
    return directName;
  }

  const firstName = asStringOrNull(getSessionClaim(sessionClaims, "first_name"));
  const lastName = asStringOrNull(getSessionClaim(sessionClaims, "last_name"));
  const combined = [firstName, lastName].filter(Boolean).join(" ").trim();

  return combined.length > 0 ? combined : null;
}

function getImageFromSessionClaims(sessionClaims: unknown): string | null {
  return (
    asStringOrNull(getSessionClaim(sessionClaims, "image_url")) ??
    asStringOrNull(getSessionClaim(sessionClaims, "picture"))
  );
}

export async function getOrCreateUserFromClerk(): Promise<AppUser | null> {
  const { userId: clerkUserId, sessionClaims } = await auth();
  if (!clerkUserId) {
    return null;
  }

  let clerk: Awaited<ReturnType<typeof currentUser>> | null = null;
  try {
    clerk = await currentUser();
  } catch (error) {
    console.warn(
      "Failed to fetch Clerk profile via currentUser(); falling back to session claims.",
      error,
    );
  }

  const primaryEmail =
    clerk?.emailAddresses.find(
      (email) => email.id === clerk.primaryEmailAddressId,
    )?.emailAddress ??
    clerk?.emailAddresses[0]?.emailAddress ??
    getEmailFromSessionClaims(sessionClaims) ??
    null;

  const fullName = clerk?.fullName ?? getNameFromSessionClaims(sessionClaims);
  const imageUrl = clerk?.imageUrl ?? getImageFromSessionClaims(sessionClaims);

  return prisma.user.upsert({
    where: { clerkUserId },
    create: {
      clerkUserId,
      email: primaryEmail,
      name: fullName,
      imageUrl,
    },
    update: {
      email: primaryEmail,
      name: fullName,
      imageUrl,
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
