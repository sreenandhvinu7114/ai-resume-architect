import type { NextResponse } from "next/server";
import { getAIProvider } from "@/lib/ai";
import { verifyRequestConsent } from "@/lib/privacy/consent";
import { apiError, getClientIp } from "@/lib/security/headers";
import { validateSameOrigin } from "@/lib/security/origin";
import {
  checkDailyRequestBudget,
  checkDistributedRateLimit,
} from "@/lib/security/rate-limit";
import { safeLog } from "@/lib/security/sanitize";

export interface GuardSuccess {
  ok: true;
  provider: ReturnType<typeof getAIProvider>;
  rateLimitMode: string;
}

export interface GuardFailure {
  ok: false;
  response: NextResponse;
}

/**
 * Shared server-side guard for every AI-backed endpoint:
 * 1. Same-origin validation (CSRF / cross-origin block)
 * 2. Content-Length cap (under Vercel 4.5 MB limit)
 * 3. Distributed rate limiting (Upstash Redis REST when configured, memory fallback otherwise)
 * 4. Provider configuration check
 * 5. Server-issued short-lived consent token verification (NEVER trusts a client boolean)
 * 6. Daily request budget cap
 */
export async function guardAIRequest(
  request: Request,
  options: {
    route: string;
    maxRequests?: number;
    windowMs?: number;
    maxBytes?: number;
    requireConsent?: boolean;
  }
): Promise<GuardSuccess | GuardFailure> {
  const originCheck = validateSameOrigin(request);
  if (!originCheck.ok) {
    safeLog("warn", "origin_blocked", { route: options.route, status: 403 });
    return {
      ok: false,
      response: apiError("ORIGIN_BLOCKED", originCheck.reason || "Cross-origin request blocked.", 403),
    };
  }

  const maxBytes = options.maxBytes ?? 3_800_000;
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > maxBytes) {
    return {
      ok: false,
      response: apiError("PAYLOAD_TOO_LARGE", "Request body exceeds the 3.8 MB limit.", 413),
    };
  }

  const rl = await checkDistributedRateLimit(
    `${options.route}:${getClientIp(request)}`,
    options.maxRequests,
    options.windowMs
  );
  if (!rl.allowed) {
    safeLog("warn", "rate_limited", {
      route: options.route,
      status: 429,
      mode: rl.mode,
    });
    return {
      ok: false,
      response: apiError(
        "RATE_LIMITED",
        `Too many requests. Please retry in ${rl.retryAfterSec}s.`,
        429
      ),
    };
  }

  const provider = getAIProvider();
  if (!provider.isConfigured) {
    return {
      ok: false,
      response: apiError(
        "MISSING_KEY",
        "AI provider API key is not configured on the server.",
        503
      ),
    };
  }

  if (options.requireConsent !== false) {
    const consent = verifyRequestConsent(request, provider.name);
    if (!consent.valid) {
      safeLog("warn", "consent_missing_or_invalid", {
        route: options.route,
        status: 403,
      });
      return {
        ok: false,
        response: apiError("CONSENT_REQUIRED", consent.reason, 403),
      };
    }
  }

  const budget = checkDailyRequestBudget();
  if (!budget.allowed) {
    safeLog("warn", "daily_budget_reached", { route: options.route, status: 429 });
    return {
      ok: false,
      response: apiError(
        "QUOTA_EXCEEDED",
        "Daily AI request cap reached for this server instance. Please continue manually or retry tomorrow.",
        429
      ),
    };
  }

  return { ok: true, provider, rateLimitMode: rl.mode };
}
