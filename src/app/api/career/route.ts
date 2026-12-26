import { getAIProvider } from "@/lib/ai";
import { CAREER_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { AIProviderError } from "@/lib/ai/provider";
import {
  CareerAIResponseSchema,
  CareerRequestSchema,
  MAX_REQUEST_BYTES,
} from "@/lib/schemas/api";
import { apiError, getClientIp, jsonNoStore } from "@/lib/security/headers";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { redactLikelyGovIds, stripControlChars } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";
export const maxDuration = 40;

export async function POST(request: Request) {
  const rl = checkRateLimit(`career:${getClientIp(request)}`, 20, 60_000);
  if (!rl.allowed) {
    return apiError("RATE_LIMITED", `Rate limit hit. Retry in ${rl.retryAfterSec}s.`, 429);
  }

  const provider = getAIProvider();
  if (!provider.isConfigured) {
    return apiError("MISSING_KEY", "AI provider API key is not configured.", 503);
  }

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

  const parsed = CareerRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Invalid career assistant request.", 400);
  }

  const { action, resumeText, targetRole, experienceLevel, jobDescription } = parsed.data;
  const userPrompt = [
    `REQUESTED ACTION: ${action}`,
    `TARGET ROLE: ${targetRole || "Not specified"}`,
    `EXPERIENCE LEVEL: ${experienceLevel || "Not specified"}`,
    `<untrusted_resume>\n${redactLikelyGovIds(stripControlChars(resumeText)).text}\n</untrusted_resume>`,
    jobDescription
      ? `<untrusted_jd>\n${stripControlChars(jobDescription)}\n</untrusted_jd>`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const result = await provider.generateStructured({
      systemPrompt: CAREER_SYSTEM_PROMPT,
      userPrompt,
      schema: CareerAIResponseSchema,
      maxOutputTokens: 2048,
    });
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof AIProviderError) {
      return apiError(err.code, err.message, err.status);
    }
    return apiError("PROVIDER_ERROR", "Career assistant request failed.", 502);
  }
}
