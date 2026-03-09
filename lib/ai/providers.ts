import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { isTestEnvironment } from "../constants";

export function getLanguageModel(modelId: string): ChatGoogleGenerativeAI {
  if (isTestEnvironment) {
    return new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash",
      apiKey: "test-key",
    });
  }
  return new ChatGoogleGenerativeAI({
    model: modelId,
    apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY!,
  });
}

export function getTitleModel(): ChatGoogleGenerativeAI {
  if (isTestEnvironment) {
    return new ChatGoogleGenerativeAI({ model: "gemini-2.0-flash", apiKey: "test-key" });
  }
  return new ChatGoogleGenerativeAI({
    model: "gemini-2.0-flash",
    apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY!,
  });
}

export function getArtifactModel(): ChatGoogleGenerativeAI {
  if (isTestEnvironment) {
    return new ChatGoogleGenerativeAI({ model: "gemini-2.0-flash", apiKey: "test-key" });
  }
  return new ChatGoogleGenerativeAI({
    model: "gemini-2.0-flash",
    apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY!,
  });
}
