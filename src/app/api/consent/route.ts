import { z } from "zod";
import { getAIProvider } from "@/lib/ai";
import {
  isConsentSecretPersistent,
  issueConsentToken,
  verifyRequestConsent,
} from "@/lib/privacy/consent";
import { apiError, getClientIp, jsonNoStore } from "@/lib/security/headers";
import { validateSameOrigin } from "@/lib/security/origin";
import { checkDistributedRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const GrantConsentSchema = z.object({
  ageConfirmed: z.literal(true),
  acceptedTerms: z.literal(true),
  purposes: z
    .array(
      z.enum([
        "chat",
        "extract",
        "ocr",
        "ats",
        "tailor",
        "career",
        "interview",
        "cover_letter",
        "github_analysis",
      ])
    )
    .min(1)
    .max(9)
    .default(["chat", "extract", "ocr", "ats", "tailor", "career", "interview", "cover_letter", "github_analysis"]),
});

export async function GET(request: Request) {
  const provider = getAIProvider();
  const current = verifyRequestConsent(request, provider.name);
  return jsonNoStore({
    disclosure: provider.getDisclosure(),
    consentSecretPersistent: isConsentSecretPersistent(),
    activeConsent: current.valid
      ? {
          valid: true,
          expiresAt: new Date(current.payload.exp * 1000).toISOString(),
          provider: current.payload.provider,
          purposes: current.payload.purposes,
        }
      : { valid: false },
  });
}

export async function POST(request: Request) {
  const origin = validateSameOrigin(request);
  if (!origin.ok) {
    return apiError("ORIGIN_BLOCKED", origin.reason || "Cross-origin request blocked.", 403);
  }

  const rl = await checkDistributedRateLimit(`consent:${getClientIp(request)}`, 20, 60_000);
  if (!rl.allowed) {
    return apiError("RATE_LIMITED", `Too many requests. Retry in ${rl.retryAfterSec}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Invalid JSON payload.", 400);
  }

  const parsed = GrantConsentSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "CONSENT_INVALID",
      "You must confirm you are 18 or older and accept external AI processing terms.",
      400
    );
  }

  const provider = getAIProvider();
  const { token, payload } = issueConsentToken({
    provider: provider.name,
    purposes: parsed.data.purposes,
    ageConfirmed: true,
  });

  return jsonNoStore({
    token,
    provider: payload.provider,
    purposes: payload.purposes,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
    disclosure: provider.getDisclosure(),
  });
}
