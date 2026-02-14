import { MODEL_IDS } from "@/ai/providers";
import { z } from "zod";

export const modelIdSchema = z.enum(MODEL_IDS);

export const postChatRequestSchema = z.object({
  chatId: z.string().min(1).optional(),
  selectedModel: modelIdSchema,
  messages: z.array(
    z.object({
      id: z.string(),
      role: z.enum(["user", "assistant", "system", "tool"]),
      parts: z.array(z.unknown()).optional(),
    }),
  ),
});

export const createChatRequestSchema = z.object({
  selectedModel: modelIdSchema.optional(),
});

export const patchChatRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("rename"),
    title: z.string().trim().min(1).max(120),
  }),
  z.object({
    action: z.literal("archive"),
  }),
  z.object({
    action: z.literal("unarchive"),
  }),
]);

export const themePreferenceSchema = z.enum(["system", "light", "dark"]);

export const patchProfileRequestSchema = z.object({
  defaultModel: modelIdSchema.optional(),
  defaultTheme: themePreferenceSchema.optional(),
  defaultSystemPrompt: z.string().max(6000).nullable().optional(),
  apiKey: z.string().min(1).max(1024).optional(),
  apiKeyProvider: z.string().min(1).max(64).optional(),
});
