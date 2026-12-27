import { CHAT_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { AIProviderError } from "@/lib/ai/provider";
import {
  ChatAIResponseSchema,
  ChatRequestSchema,
  MAX_REQUEST_BYTES,
} from "@/lib/schemas/api";
import { guardAIRequest } from "@/lib/security/api-guard";
import { apiError } from "@/lib/security/headers";
import {
  detectPromptInjection,
  redactLikelyGovIds,
  safeLog,
  stripControlChars,
} from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function POST(request: Request) {
  const guard = await guardAIRequest(request, { route: "chat" });
  if (!guard.ok) return guard.response;
  const { provider } = guard;

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_REQUEST_BYTES) {
      return apiError("PAYLOAD_TOO_LARGE", "Request body exceeds the 3.8 MB limit.", 413);
    }
    body = JSON.parse(raw);
  } catch {
    return apiError("INVALID_JSON", "Invalid JSON request body.", 400);
  }

  const parsed = ChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Invalid chat request payload.", 400);
  }

  const { userMessage, history, resumeSummary, action } = parsed.data;
  const inj = detectPromptInjection(userMessage);
  const cleanUserMsg = redactLikelyGovIds(inj.sanitized).text;
  if (inj.detected) {
    safeLog("warn", "prompt_injection_pattern_detected", { route: "chat" });
  }

  const historyText = history
    .slice(-10)
    .map((m) => `${m.role === "user" ? "USER" : "ASSISTANT"}: ${stripControlChars(m.content)}`)
    .join("\n");

  const actionNote =
    action === "skip"
      ? "The user chose to SKIP the previous question. Acknowledge briefly and ask about a different missing section."
      : action === "return_incomplete"
        ? "The user wants to return to the most important incomplete section. Ask one clear question about it."
        : action === "edit_earlier"
          ? "The user wants to edit or clarify an earlier answer. Extract the updated fact cleanly."
          : "Respond naturally to the user's message and ask one next question based on what is still missing.";

  const userPrompt = [
    `ACTION: ${actionNote}`,
    `CURRENT RESUME CONTEXT (do NOT re-ask for knownFields):`,
    JSON.stringify(resumeSummary),
    historyText ? `RECENT CONVERSATION:\n${historyText}` : "",
    `<untrusted_user_message>\n${cleanUserMsg}\n</untrusted_user_message>`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      };

      try {
        send("status", { state: "thinking" });

        const result = await provider.generateStructured({
          systemPrompt: CHAT_SYSTEM_PROMPT,
          userPrompt,
          schema: ChatAIResponseSchema,
          maxOutputTokens: 2048,
        });

        const words = result.reply.split(/(\s+)/);
        const chunkSize = 6;
        for (let i = 0; i < words.length; i += chunkSize) {
          const chunk = words.slice(i, i + chunkSize).join("");
          send("delta", { text: chunk });
        }

        send("done", { payload: result });
      } catch (err) {
        if (err instanceof AIProviderError) {
          send("error", { code: err.code, message: err.message });
        } else {
          send("error", {
            code: "PROVIDER_ERROR",
            message: "Unable to process chat request right now.",
          });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
