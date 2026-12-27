import { ATS_INSIGHTS_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { AIProviderError } from "@/lib/ai/provider";
import {
  AtsInsightsAIResponseSchema,
  AtsInsightsRequestSchema,
  MAX_REQUEST_BYTES,
} from "@/lib/schemas/api";
import { guardAIRequest } from "@/lib/security/api-guard";
import { apiError, jsonNoStore } from "@/lib/security/headers";
import { detectPromptInjection, redactLikelyGovIds } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";
export const maxDuration = 35;

export async function POST(request: Request) {
  const guard = await guardAIRequest(request, {
    route: "ats",
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!guard.ok) return guard.response;
  const { provider } = guard;

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_REQUEST_BYTES) {
      return apiError("PAYLOAD_TOO_LARGE", "Payload too large.", 413);
    }
    body = JSON.parse(raw);
  } catch {
    return apiError("INVALID_JSON", "Invalid JSON body.", 400);
  }

  const parsed = AtsInsightsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Invalid ATS insights request.", 400);
  }

  const { resumeText, jobDescription, targetRole, missingKeywords } = parsed.data;
  const safeResume = redactLikelyGovIds(detectPromptInjection(resumeText).sanitized).text;
  const safeJd = jobDescription ? detectPromptInjection(jobDescription).sanitized : "";

  const userPrompt = [
    `TARGET ROLE: ${targetRole || "Not specified"}`,
    `MISSING LITERAL KEYWORDS: ${missingKeywords.join(", ") || "None"}`,
    `<untrusted_resume>\n${safeResume}\n</untrusted_resume>`,
    safeJd
      ? `<untrusted_jd>\n${safeJd}\n</untrusted_jd>`
      : "No job description provided.",
  ].join("\n\n");

  try {
    const result = await provider.generateStructured({
      systemPrompt: ATS_INSIGHTS_SYSTEM_PROMPT,
      userPrompt,
      schema: AtsInsightsAIResponseSchema,
      maxOutputTokens: 1536,
    });
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof AIProviderError) {
      return apiError(err.code, err.message, err.status);
    }
    return apiError("PROVIDER_ERROR", "Failed to generate ATS insights.", 502);
  }
}
