import { createGroq, groq } from "@ai-sdk/groq";
import { extractReasoningMiddleware, wrapLanguageModel } from "ai";

export const MODEL_IDS = [
  "kimi-k2",
  "qwen3-32b",
  "gpt-oss-120b",
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "deepseek-r1-distill-llama-70b",
  "llama-3.3-70b-versatile",
] as const;

export type modelID = (typeof MODEL_IDS)[number];

export const MODELS = [...MODEL_IDS];
export const defaultModel: modelID = "kimi-k2";

type GroqProvider = ReturnType<typeof createGroq>;

function buildLanguageModels(provider: GroqProvider) {
  return {
    "kimi-k2": provider("moonshotai/kimi-k2-instruct-0905"),
    "qwen3-32b": wrapLanguageModel({
      middleware: extractReasoningMiddleware({
        tagName: "think",
      }),
      model: provider("qwen/qwen3-32b"),
    }),
    "gpt-oss-120b": wrapLanguageModel({
      middleware: extractReasoningMiddleware({
        tagName: "think",
      }),
      model: provider("openai/gpt-oss-120b"),
    }),
    "meta-llama/llama-4-scout-17b-16e-instruct": provider(
      "meta-llama/llama-4-scout-17b-16e-instruct",
    ),
    "deepseek-r1-distill-llama-70b": wrapLanguageModel({
      middleware: extractReasoningMiddleware({
        tagName: "think",
      }),
      model: provider("deepseek-r1-distill-llama-70b"),
    }),
    "llama-3.3-70b-versatile": provider("llama-3.3-70b-versatile"),
  } satisfies Record<modelID, ReturnType<GroqProvider>>;
}

export function resolveLanguageModel(modelId: modelID, apiKey?: string) {
  const provider = apiKey ? createGroq({ apiKey }) : groq;
  const languageModels = buildLanguageModels(provider);
  return languageModels[modelId];
}
