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

type SessionUserIdentity = {
  clerkUserId: string;
  email: string | null;
  name: string | null;
  imageUrl: string | null;
};

const USER_SYNC_TTL_MS = 1000 * 60 * 15;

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

function isUserRecordStale(updatedAt: Date): boolean {
  return Date.now() - updatedAt.getTime() >= USER_SYNC_TTL_MS;
}

function getIdentityNeedsData(identity: SessionUserIdentity, existing: AppUser): boolean {
  return (
    (!existing.email && Boolean(identity.email)) ||
    (!existing.name && Boolean(identity.name)) ||
    (!existing.imageUrl && Boolean(identity.imageUrl))
  );
}

function mergeIdentityWithClerkProfile(
  identity: SessionUserIdentity,
  clerk: Awaited<ReturnType<typeof currentUser>> | null,
): SessionUserIdentity {
  if (!clerk) {
    return identity;
  }

  const email =
    clerk.emailAddresses.find((item) => item.id === clerk.primaryEmailAddressId)
      ?.emailAddress ??
    clerk.emailAddresses[0]?.emailAddress ??
    identity.email;

  return {
    clerkUserId: identity.clerkUserId,
    email: email ?? null,
    name: clerk.fullName ?? identity.name,
    imageUrl: clerk.imageUrl ?? identity.imageUrl,
  };
}

function hasIdentityDiff(identity: SessionUserIdentity, existing: AppUser): boolean {
  return (
    identity.email !== existing.email ||
    identity.name !== existing.name ||
    identity.imageUrl !== existing.imageUrl
  );
}

export async function getSessionUserIdentity(): Promise<SessionUserIdentity | null> {
  const { userId: clerkUserId, sessionClaims } = await auth();
  if (!clerkUserId) {
    return null;
  }

  return {
    clerkUserId,
    email: getEmailFromSessionClaims(sessionClaims),
    name: getNameFromSessionClaims(sessionClaims),
    imageUrl: getImageFromSessionClaims(sessionClaims),
  };
}

export async function syncUserRecordIfNeeded(
  identity: SessionUserIdentity | null,
  options?: { enrichFromClerk?: boolean },
): Promise<AppUser | null> {
  if (!identity) {
    return null;
  }

  const existing = await prisma.user.findUnique({
    where: { clerkUserId: identity.clerkUserId },
  });

  if (!existing) {
    return prisma.user.create({
      data: {
        clerkUserId: identity.clerkUserId,
        email: identity.email,
        name: identity.name,
        imageUrl: identity.imageUrl,
      },
    });
  }

  const stale = isUserRecordStale(existing.updatedAt);
  const shouldSync = stale || getIdentityNeedsData(identity, existing);

  if (!shouldSync) {
    return existing;
  }

  let nextIdentity = identity;

  if (options?.enrichFromClerk) {
    try {
      const clerk = await currentUser();
      nextIdentity = mergeIdentityWithClerkProfile(identity, clerk);
    } catch (error) {
      console.warn(
        "Failed to fetch Clerk profile via currentUser(); falling back to session claims.",
        error,
      );
    }
  }

  if (!hasIdentityDiff(nextIdentity, existing) && !stale) {
    return existing;
  }

  return prisma.user.update({
    where: { id: existing.id },
    data: {
      email: nextIdentity.email,
      name: nextIdentity.name,
      imageUrl: nextIdentity.imageUrl,
    },
  });
}

export async function getOrCreateUserFromClerk(): Promise<AppUser | null> {
  const identity = await getSessionUserIdentity();
  return syncUserRecordIfNeeded(identity, { enrichFromClerk: true });
}

export async function requireAppUser(): Promise<AppUser> {
  const identity = await getSessionUserIdentity();
  const user = await syncUserRecordIfNeeded(identity, { enrichFromClerk: true });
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
