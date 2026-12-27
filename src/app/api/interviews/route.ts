import { z } from "zod";
import { CORE_SAFETY_RULES } from "@/lib/ai/prompts";
import { AIProviderError } from "@/lib/ai/provider";
import { MAX_REQUEST_BYTES } from "@/lib/schemas/api";
import { guardAIRequest } from "@/lib/security/api-guard";
import { apiError, jsonNoStore } from "@/lib/security/headers";
import { detectPromptInjection, redactLikelyGovIds } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";
export const maxDuration = 40;

const InterviewRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("generate"),
    category: z.enum(["technical", "hr", "behavioural", "role", "resume", "project"]),
    targetRole: z.string().max(200).default(""),
    company: z.string().max(200).optional(),
    resumeText: z.string().min(10).max(40_000),
  }),
  z.object({
    mode: z.literal("evaluate"),
    question: z.string().min(5).max(1_000),
    answer: z.string().min(5).max(8_000),
    targetRole: z.string().max(200).default(""),
  }),
]);

const InterviewQuestionsResponseSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().max(600),
        focusArea: z.string().max(120),
        modelAnswerOutline: z.string().max(1_500),
        tip: z.string().max(400),
      })
    )
    .min(1)
    .max(8),
  advisoryNote: z.string().max(400),
});

const InterviewEvalResponseSchema = z.object({
  overallScore: z.number().min(0).max(100),
  rubric: z.object({
    relevance: z.number().min(0).max(10),
    accuracy: z.number().min(0).max(10),
    clarity: z.number().min(0).max(10),
    structure: z.number().min(0).max(10),
    completeness: z.number().min(0).max(10),
    communication: z.number().min(0).max(10),
  }),
  starFeedback: z.string().max(1_200),
  strengths: z.array(z.string().max(300)).max(6),
  improvements: z.array(z.string().max(300)).max(6),
  advisoryNote: z.string().max(400),
});

const INTERVIEW_PROMPT = `
You are an honest, constructive interview preparation coach.
${CORE_SAFETY_RULES}
- Every question and outline must stay strictly grounded in the user's real resume facts.
- Feedback is strictly advisory and never represents an actual employer hiring decision.
- Never invent user achievements or project details inside model answer outlines.
`.trim();

export async function POST(request: Request) {
  const guard = await guardAIRequest(request, {
    route: "interviews",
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

  const parsed = InterviewRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Invalid interview request payload.", 400);
  }

  try {
    if (parsed.data.mode === "generate") {
      const safeResume = redactLikelyGovIds(
        detectPromptInjection(parsed.data.resumeText).sanitized
      ).text;
      const userPrompt = [
        `Generate 5 focused ${parsed.data.category} interview questions for role "${parsed.data.targetRole || "General"}"${parsed.data.company ? ` at "${parsed.data.company}"` : ""}.`,
        `Use ONLY real facts present inside <untrusted_resume> below.`,
        `<untrusted_resume>\n${safeResume}\n</untrusted_resume>`,
      ].join("\n\n");

      const result = await provider.generateStructured({
        systemPrompt: INTERVIEW_PROMPT,
        userPrompt,
        schema: InterviewQuestionsResponseSchema,
        maxOutputTokens: 2048,
      });
      return jsonNoStore(result);
    }

    const safeQ = detectPromptInjection(parsed.data.question).sanitized;
    const safeA = redactLikelyGovIds(detectPromptInjection(parsed.data.answer).sanitized).text;
    const userPrompt = [
      `Evaluate this interview answer using the 6-dimension rubric (Relevance, Accuracy, Clarity, Structure, Completeness, Communication, each 0-10) and STAR method.`,
      `ROLE: ${parsed.data.targetRole || "General"}`,
      `QUESTION: ${safeQ}`,
      `<untrusted_user_message>\n${safeA}\n</untrusted_user_message>`,
    ].join("\n\n");

    const result = await provider.generateStructured({
      systemPrompt: INTERVIEW_PROMPT,
      userPrompt,
      schema: InterviewEvalResponseSchema,
      maxOutputTokens: 1536,
    });
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof AIProviderError) {
      return apiError(err.code, err.message, err.status);
    }
    return apiError("PROVIDER_ERROR", "Interview preparation request failed.", 502);
  }
}
