import { GeminiDeveloperProvider } from "./providers/gemini-developer";
import { UnconfiguredProvider } from "./providers/unconfigured";
import { VertexAIProvider } from "./providers/vertex-ai";
import type { AIProvider } from "./types";

/**
 * Trusted server-side provider registry.
 * Provider selection comes strictly from server env vars (AI_PROVIDER),
 * never from client input, and never silently switches vendors.
 */
export function resolveProviderFromEnv(): AIProvider {
  const configured = (process.env.AI_PROVIDER?.trim() || "gemini-developer").toLowerCase();

  switch (configured) {
    case "none":
    case "disabled":
      return new UnconfiguredProvider();
    case "vertex-ai":
    case "vertex":
      return new VertexAIProvider();
    case "gemini":
    case "gemini-developer":
    default:
      return new GeminiDeveloperProvider();
  }
}

export function getAIProvider(): AIProvider {
  return resolveProviderFromEnv();
}
