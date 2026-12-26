import { getAIProvider } from "@/lib/ai";
import { CHAT_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { AIProviderError } from "@/lib/ai/provider";
import {
  ChatAIResponseSchema,
  ChatRequestSchema,
  MAX_REQUEST_BYTES,
} from "@/lib/schemas/api";
import { apiError, getClientIp } from "@/lib/security/headers";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { redactLikelyGovIds, stripControlChars } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_REQUEST_BYTES) {
    return apiError("PAYLOAD_TOO_LARGE", "Request body exceeds the 3.8 MB limit.", 413);
  }

  const rl = checkRateLimit(`chat:${getClientIp(request)}`);
  if (!rl.allowed) {
    return apiError(
      "RATE_LIMITED",
      `Too many requests. Please retry in ${rl.retryAfterSec}s.`,
      429
    );
  }

  const provider = getAIProvider();
  if (!provider.isConfigured) {
    return apiError(
      "MISSING_KEY",
      "AI provider API key is not configured on the server.",
      503
    );
  }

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
  const cleanUserMsg = redactLikelyGovIds(stripControlChars(userMessage)).text;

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

  // Stream response using Server-Sent Events (status -> reply text chunks -> final structured payload)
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

        // Stream the reply in small natural chunks for responsive UX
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
