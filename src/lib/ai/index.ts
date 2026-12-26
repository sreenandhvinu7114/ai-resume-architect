import { GeminiProvider } from "./gemini";
import type { AIProvider } from "./provider";

let cachedProvider: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (cachedProvider) return cachedProvider;

  const providerName = (process.env.AI_PROVIDER?.trim() || "gemini").toLowerCase();
  switch (providerName) {
    case "gemini":
    default:
      cachedProvider = new GeminiProvider();
      return cachedProvider;
  }
}
