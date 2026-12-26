import { getAIProvider } from "@/lib/ai";
import { TAILOR_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { AIProviderError } from "@/lib/ai/provider";
import {
  MAX_REQUEST_BYTES,
  TailorAIResponseSchema,
  TailorRequestSchema,
} from "@/lib/schemas/api";
import { getDisplayText } from "@/lib/schemas/resume";
import { apiError, getClientIp, jsonNoStore } from "@/lib/security/headers";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { stripControlChars } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function POST(request: Request) {
  const rl = checkRateLimit(`tailor:${getClientIp(request)}`, 12, 60_000);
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

  const parsed = TailorRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Invalid tailoring request.", 400);
  }

  const { resume, jobDescription, targetRole } = parsed.data;

  // Send only the compact facts needed to tailor
  const compactResume = {
    summary: getDisplayText(resume.basics.summary),
    skills: {
      technical: resume.skills.technical.filter((s) => s.status === "approved").map(getDisplayText),
      programmingLanguages: resume.skills.programmingLanguages
        .filter((s) => s.status === "approved")
        .map(getDisplayText),
      soft: resume.skills.soft.filter((s) => s.status === "approved").map(getDisplayText),
    },
    experience: resume.experience
      .filter((e) => e.status === "approved")
      .map((e) => ({
        id: e.id,
        role: e.role,
        company: e.company,
        bullets: e.bullets.map((b) => ({ id: b.id, text: getDisplayText(b) })),
      })),
    internships: resume.internships
      .filter((e) => e.status === "approved")
      .map((e) => ({
        id: e.id,
        role: e.role,
        company: e.company,
        bullets: e.bullets.map((b) => ({ id: b.id, text: getDisplayText(b) })),
      })),
    projects: resume.projects
      .filter((p) => p.status === "approved")
      .map((p) => ({
        id: p.id,
        name: p.name,
        techStack: p.techStack,
        bullets: p.bullets.map((b) => ({ id: b.id, text: getDisplayText(b) })),
      })),
    sectionOrder: resume.meta.sectionOrder,
  };

  const userPrompt = [
    `TARGET ROLE: ${targetRole || resume.meta.targetRole || "Not specified"}`,
    `CURRENT RESUME (compact JSON):`,
    JSON.stringify(compactResume),
    `<untrusted_jd>\n${stripControlChars(jobDescription)}\n</untrusted_jd>`,
  ].join("\n\n");

  try {
    const result = await provider.generateStructured({
      systemPrompt: TAILOR_SYSTEM_PROMPT,
      userPrompt,
      schema: TailorAIResponseSchema,
      maxOutputTokens: 2560,
    });
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof AIProviderError) {
      return apiError(err.code, err.message, err.status);
    }
    return apiError("PROVIDER_ERROR", "Failed to tailor resume.", 502);
  }
}
