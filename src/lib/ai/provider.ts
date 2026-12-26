import { z } from "zod";

export interface AIError {
  code:
    | "MISSING_KEY"
    | "QUOTA_EXCEEDED"
    | "TIMEOUT"
    | "INVALID_OUTPUT"
    | "PROVIDER_ERROR";
  message: string;
  status: number;
}

export class AIProviderError extends Error {
  public readonly code: AIError["code"];
  public readonly status: number;

  constructor(code: AIError["code"], message: string, status = 500) {
    super(message);
    this.name = "AIProviderError";
    this.code = code;
    this.status = status;
  }
}

export interface GenerateStructuredOptions<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  model?: string;
  image?: {
    base64: string;
    mimeType: "image/jpeg" | "image/png" | "image/webp";
  };
  timeoutMs?: number;
  maxOutputTokens?: number;
}

export interface AIProviderStatus {
  configured: boolean;
  provider: string;
  model: string;
}

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  readonly isConfigured: boolean;
  getStatus(): AIProviderStatus;
  generateStructured<T>(options: GenerateStructuredOptions<T>): Promise<T>;
}
