import type { ThemePreference } from "@prisma/client";
import type { modelID } from "@/ai/providers";

export type ProfileSettingsResponse = {
  defaultModel: modelID;
  defaultTheme: ThemePreference;
  defaultSystemPrompt: string | null;
  apiKeyConfigured: boolean;
  apiKeyLast4: string | null;
  apiKeyProvider: string | null;
};
