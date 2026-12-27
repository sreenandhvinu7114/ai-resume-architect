import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  AIProviderError,
  type AIProvider,
  type AIProviderDisclosure,
  type AIProviderStatus,
  type GenerateStructuredOptions,
  type ProviderCapabilities,
} from "../types";

export function normalizeGeminiError(error: unknown): AIProviderError {
  if (error instanceof AIProviderError) return error;

  const rawMsg = error instanceof Error ? error.message : String(error);
  const lower = rawMsg.toLowerCase();

  if (lower.includes("abort") || lower.includes("timeout")) {
    return new AIProviderError("TIMEOUT", "AI request timed out. Please retry.", 504);
  }
  if (
    lower.includes("429") ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted") ||
    lower.includes("rate limit")
  ) {
    return new AIProviderError(
      "QUOTA_EXCEEDED",
      "AI quota or rate limit exceeded. Please wait and retry.",
      429
    );
  }
  if (
    lower.includes("api key") ||
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("unauthenticated")
  ) {
    return new AIProviderError(
      "MISSING_KEY",
      "AI provider credentials are missing or invalid on the server.",
      503
    );
  }

  return new AIProviderError(
    "PROVIDER_ERROR",
    "The AI provider could not complete this request. Please retry.",
    502
  );
}

export function zodToGeminiJsonSchema(schema: z.ZodType<unknown>): Record<string, unknown> {
  const generated = z.toJSONSchema(schema, {
    target: "draft-2020-12",
  }) as Record<string, unknown>;
  delete generated["$schema"];
  return generated;
}

export class GeminiDeveloperProvider implements AIProvider {
  public readonly name = "gemini-developer";
  public readonly displayName = "Google Gemini Developer API (AI Studio)";
  public readonly model: string;
  private readonly ocrModel: string;
  private readonly apiKey: string;
  private client: GoogleGenAI | null = null;

  public readonly capabilities: ProviderCapabilities = {
    structuredOutput: true,
    documentExtraction: true,
    imageOcr: true,
    streaming: true,
    // Under Google's Gemini API Additional Terms, AI Studio API is restricted
    // from apps directed at or likely to be accessed by under-18 individuals.
    commercialConsumerEligible: false,
    requiresAge18Plus: true,
    trainsOnFreeTier: true,
  };

  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
    this.model = process.env.AI_MODEL?.trim() || "gemini-3.8-flash";
    this.ocrModel = process.env.AI_OCR_MODEL?.trim() || this.model;
  }

  public get isConfigured(): boolean {
    return this.apiKey.length > 0 && this.apiKey !== "your_gemini_api_key_here";
  }

  public getStatus(): AIProviderStatus {
    return {
      configured: this.isConfigured,
      provider: this.name,
      displayName: this.displayName,
      model: this.model,
      capabilities: this.capabilities,
      eligibilityWarning:
        "Gemini Developer API terms restrict use in apps likely to be accessed by users under 18. Free keys may use submitted data to improve Google products. Migrate to Vertex AI or another enterprise provider before broad public commercial launch.",
    };
  }

  public getDisclosure(): AIProviderDisclosure {
    return {
      providerId: this.name,
      displayName: this.displayName,
      model: this.model,
      retentionNotice:
        "Submitted text is processed by Google under the Gemini API terms. Free/unpaid keys permit Google to use submitted content to improve its products with possible human review. Paid/billing-enabled keys do not train models, though abuse-monitoring retention may still apply. Complete deletion from third-party systems cannot be guaranteed.",
      eligibilityWarning:
        "Restricted to users aged 18 and over. Do not submit real personal data when using a free/unpaid API key.",
      capabilities: this.capabilities,
    };
  }

  private getClient(): GoogleGenAI {
    if (!this.isConfigured) {
      throw new AIProviderError(
        "MISSING_KEY",
        "GEMINI_API_KEY is not configured on the server.",
        503
      );
    }
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    }
    return this.client;
  }

  private async runOnce<T>(
    options: GenerateStructuredOptions<T>,
    jsonSchema: Record<string, unknown>,
    extraHint?: string
  ): Promise<T> {
    const ai = this.getClient();
    const timeoutMs =
      options.timeoutMs ?? (Number(process.env.AI_REQUEST_TIMEOUT_MS) || 30_000);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const targetModel = options.model ?? (options.image ? this.ocrModel : this.model);
      const userText = extraHint
        ? `${options.userPrompt}\n\n${extraHint}`
        : options.userPrompt;

      const contents = options.image
        ? [
            {
              inlineData: {
                mimeType: options.image.mimeType,
                data: options.image.base64.replace(/^data:[^;]+;base64,/, ""),
              },
            },
            { text: userText },
          ]
        : userText;

      const response = await ai.models.generateContent({
        model: targetModel,
        contents,
        config: {
          systemInstruction: options.systemPrompt,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
          temperature: options.image ? 0.1 : 0.3,
          maxOutputTokens: options.maxOutputTokens ?? 2048,
          abortSignal: controller.signal,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        throw new AIProviderError("INVALID_OUTPUT", "AI returned an empty response.", 502);
      }

      const cleanJson = rawText
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      const parsedJson: unknown = JSON.parse(cleanJson);
      const validated = options.schema.safeParse(parsedJson);
      if (!validated.success) {
        throw new AIProviderError(
          "INVALID_OUTPUT",
          "AI output did not match the expected schema.",
          502
        );
      }
      return validated.data;
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new AIProviderError("INVALID_OUTPUT", "AI returned malformed JSON.", 502);
      }
      throw normalizeGeminiError(error);
    } finally {
      clearTimeout(timer);
    }
  }

  public async generateStructured<T>(
    options: GenerateStructuredOptions<T>
  ): Promise<T> {
    const jsonSchema = zodToGeminiJsonSchema(options.schema);
    try {
      return await this.runOnce(options, jsonSchema);
    } catch (firstErr) {
      if (firstErr instanceof AIProviderError && firstErr.code === "INVALID_OUTPUT") {
        return await this.runOnce(
          options,
          jsonSchema,
          "CRITICAL: Return strictly valid JSON conforming to the exact schema. Do not include commentary or markdown fences."
        );
      }
      throw firstErr;
    }
  }
}
