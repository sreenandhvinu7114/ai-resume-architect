import { GoogleGenAI } from "@google/genai";
import {
  AIProviderError,
  type AIProvider,
  type AIProviderDisclosure,
  type AIProviderStatus,
  type GenerateStructuredOptions,
  type ProviderCapabilities,
} from "../types";
import { normalizeGeminiError, zodToGeminiJsonSchema } from "./gemini-developer";

/**
 * Google Cloud Vertex AI adapter — recommended production path for commercial
 * consumer-facing SaaS deployments under enterprise Google Cloud terms.
 * Requires GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION plus GCP ADC/credentials.
 */
export class VertexAIProvider implements AIProvider {
  public readonly name = "vertex-ai";
  public readonly displayName = "Google Cloud Vertex AI (Enterprise)";
  public readonly model: string;
  private readonly ocrModel: string;
  private readonly project: string;
  private readonly location: string;
  private client: GoogleGenAI | null = null;

  public readonly capabilities: ProviderCapabilities = {
    structuredOutput: true,
    documentExtraction: true,
    imageOcr: true,
    streaming: true,
    commercialConsumerEligible: true,
    requiresAge18Plus: false,
    trainsOnFreeTier: false,
  };

  constructor() {
    this.project = process.env.GOOGLE_CLOUD_PROJECT?.trim() ?? "";
    this.location = process.env.GOOGLE_CLOUD_LOCATION?.trim() || "us-central1";
    this.model = process.env.AI_MODEL?.trim() || "gemini-2.5-flash";
    this.ocrModel = process.env.AI_OCR_MODEL?.trim() || this.model;
  }

  public get isConfigured(): boolean {
    return Boolean(this.project && this.location);
  }

  public getStatus(): AIProviderStatus {
    return {
      configured: this.isConfigured,
      provider: this.name,
      displayName: this.displayName,
      model: this.model,
      capabilities: this.capabilities,
    };
  }

  public getDisclosure(): AIProviderDisclosure {
    return {
      providerId: this.name,
      displayName: this.displayName,
      model: this.model,
      retentionNotice:
        "Submitted text is processed via Google Cloud Vertex AI under enterprise data processing terms. Customer prompts and outputs are not used to train Google foundation models. Standard cloud operational logs and abuse monitoring may still apply under your Google Cloud agreement.",
      capabilities: this.capabilities,
    };
  }

  private getClient(): GoogleGenAI {
    if (!this.isConfigured) {
      throw new AIProviderError(
        "MISSING_KEY",
        "GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION must be configured for Vertex AI.",
        503
      );
    }
    if (!this.client) {
      this.client = new GoogleGenAI({
        vertexai: true,
        project: this.project,
        location: this.location,
      });
    }
    return this.client;
  }

  public async generateStructured<T>(
    options: GenerateStructuredOptions<T>
  ): Promise<T> {
    const ai = this.getClient();
    const jsonSchema = zodToGeminiJsonSchema(options.schema);
    const timeoutMs =
      options.timeoutMs ?? (Number(process.env.AI_REQUEST_TIMEOUT_MS) || 30_000);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const targetModel = options.model ?? (options.image ? this.ocrModel : this.model);
      const contents = options.image
        ? [
            {
              inlineData: {
                mimeType: options.image.mimeType,
                data: options.image.base64.replace(/^data:[^;]+;base64,/, ""),
              },
            },
            { text: options.userPrompt },
          ]
        : options.userPrompt;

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
      const validated = options.schema.safeParse(JSON.parse(cleanJson));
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
}
