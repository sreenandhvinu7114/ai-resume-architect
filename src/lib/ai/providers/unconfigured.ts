import {
  AIProviderError,
  type AIProvider,
  type AIProviderDisclosure,
  type AIProviderStatus,
  type ProviderCapabilities,
} from "../types";

export class UnconfiguredProvider implements AIProvider {
  public readonly name = "none";
  public readonly displayName = "AI Disabled (Manual Mode)";
  public readonly model = "";
  public readonly isConfigured = false;
  public readonly capabilities: ProviderCapabilities = {
    structuredOutput: false,
    documentExtraction: false,
    imageOcr: false,
    streaming: false,
    commercialConsumerEligible: true,
    requiresAge18Plus: false,
    trainsOnFreeTier: false,
  };

  public getStatus(): AIProviderStatus {
    return {
      configured: false,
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
      model: "",
      retentionNotice: "No external AI provider is configured. All processing stays strictly in your browser.",
      capabilities: this.capabilities,
    };
  }

  public async generateStructured<T>(): Promise<T> {
    throw new AIProviderError(
      "MISSING_KEY",
      "AI features are disabled on the server. Manual editing, ATS checks, and exports remain available.",
      503
    );
  }
}
