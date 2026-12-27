// Backward-compatible re-export pointing to src/lib/ai/providers/gemini-developer.ts
export {
  GeminiDeveloperProvider as GeminiProvider,
  normalizeGeminiError,
  zodToGeminiJsonSchema,
} from "./providers/gemini-developer";
