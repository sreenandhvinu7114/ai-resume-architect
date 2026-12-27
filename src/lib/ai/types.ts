import { z } from "zod";

export interface AIError {
  code:
    | "MISSING_KEY"
    | "QUOTA_EXCEEDED"
    | "TIMEOUT"
    | "INVALID_OUTPUT"
    | "PROVIDER_ERROR"
    | "CONSENT_REQUIRED";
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

export interface TokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ProviderCapabilities {
  structuredOutput: boolean;
  documentExtraction: boolean;
  imageOcr: boolean;
  streaming: boolean;
  commercialConsumerEligible: boolean;
  requiresAge18Plus: boolean;
  trainsOnFreeTier: boolean;
}

export interface AIProviderDisclosure {
  providerId: string;
  displayName: string;
  model: string;
  retentionNotice: string;
  eligibilityWarning?: string;
  capabilities: ProviderCapabilities;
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
  displayName: string;
  capabilities: ProviderCapabilities;
  eligibilityWarning?: string;
}

export interface AIProvider {
  readonly name: string;
  readonly displayName: string;
  readonly model: string;
  readonly isConfigured: boolean;
  readonly capabilities: ProviderCapabilities;
  getStatus(): AIProviderStatus;
  getDisclosure(): AIProviderDisclosure;
  generateStructured<T>(options: GenerateStructuredOptions<T>): Promise<T>;
}
