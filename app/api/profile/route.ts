import { modelID } from "@/ai/providers";
import { prisma } from "@/lib/prisma";
import { getOrCreateProfile, requireAppUser } from "@/lib/server/auth-user";
import { encryptString } from "@/lib/server/crypto";
import { patchProfileRequestSchema } from "@/lib/server/validators";
import type { ProfileSettingsResponse } from "@/lib/types/profile";
import { z } from "zod";

function toProfileResponse(profile: {
  defaultModel: string;
  defaultTheme: "system" | "light" | "dark";
  defaultSystemPrompt: string | null;
  encryptedApiKey: string | null;
  apiKeyLast4: string | null;
  apiKeyProvider: string | null;
}): ProfileSettingsResponse {
  return {
    defaultModel: profile.defaultModel as modelID,
    defaultTheme: profile.defaultTheme,
    defaultSystemPrompt: profile.defaultSystemPrompt,
    apiKeyConfigured: Boolean(profile.encryptedApiKey),
    apiKeyLast4: profile.apiKeyLast4,
    apiKeyProvider: profile.apiKeyProvider,
  };
}

export async function GET() {
  try {
    const appUser = await requireAppUser();
    const profile = await getOrCreateProfile(appUser.id);
    return Response.json(toProfileResponse(profile));
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.error(error);
    return Response.json({ error: "Failed to load profile" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const appUser = await requireAppUser();
    const parsed = patchProfileRequestSchema.parse(await req.json());
    await getOrCreateProfile(appUser.id);

    const nonSecretUpdate: {
      defaultModel?: string;
      defaultTheme?: "system" | "light" | "dark";
      defaultSystemPrompt?: string | null;
    } = {};

    if (parsed.defaultModel !== undefined) {
      nonSecretUpdate.defaultModel = parsed.defaultModel;
    }

    if (parsed.defaultTheme !== undefined) {
      nonSecretUpdate.defaultTheme = parsed.defaultTheme;
    }

    if (parsed.defaultSystemPrompt !== undefined) {
      nonSecretUpdate.defaultSystemPrompt =
        parsed.defaultSystemPrompt?.trim() || null;
    }

    if (Object.keys(nonSecretUpdate).length > 0) {
      await prisma.profile.update({
        where: { userId: appUser.id },
        data: nonSecretUpdate,
      });
    }

    if (parsed.apiKey !== undefined) {
      if (!process.env.APP_DATA_ENCRYPTION_KEY?.trim()) {
        const profile = await prisma.profile.findUniqueOrThrow({
          where: { userId: appUser.id },
        });

        return Response.json(
          {
            error:
              "APP_DATA_ENCRYPTION_KEY is required to store API keys. Other profile fields were saved.",
            profile: toProfileResponse(profile),
          },
          { status: 400 },
        );
      }

      const normalizedApiKey = parsed.apiKey.trim();

      await prisma.profile.update({
        where: { userId: appUser.id },
        data: {
          encryptedApiKey: encryptString(normalizedApiKey),
          apiKeyLast4: normalizedApiKey.slice(-4),
          apiKeyProvider: parsed.apiKeyProvider?.trim() || "groq",
        },
      });
    }

    const profile = await prisma.profile.findUniqueOrThrow({
      where: { userId: appUser.id },
    });

    return Response.json(toProfileResponse(profile));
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

    console.error(error);
    return Response.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
