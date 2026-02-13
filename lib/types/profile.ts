import type { modelID } from "@/ai/providers";

type ThemePreference = "system" | "light" | "dark";

export type ProfileSettingsResponse = {
  defaultModel: modelID;
  defaultTheme: ThemePreference;
  defaultSystemPrompt: string | null;
  apiKeyConfigured: boolean;
  apiKeyLast4: string | null;
  apiKeyProvider: string | null;
};
