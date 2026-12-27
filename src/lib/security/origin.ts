/**
 * Same-origin validation for mutating API routes (CSRF / cross-origin protection).
 * Allows requests with no Origin header when they come from same-origin server/tests
 * (Sec-Fetch-Site is absent or same-origin/none).
 */
export function validateSameOrigin(request: Request): {
  ok: boolean;
  reason?: string;
} {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && !["same-origin", "same-site", "none"].includes(secFetchSite)) {
    return { ok: false, reason: "Cross-site request blocked." };
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    // Non-browser clients (curl, server tests) typically omit Origin
    return { ok: true };
  }

  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    "";

  try {
    const parsedOrigin = new URL(origin);
    const expectedHost = host.split(",")[0]?.trim().toLowerCase();
    if (!expectedHost) {
      return { ok: true };
    }
    if (parsedOrigin.host.toLowerCase() === expectedHost) {
      return { ok: true };
    }
    return { ok: false, reason: "Request origin does not match application host." };
  } catch {
    return { ok: false, reason: "Malformed Origin header." };
  }
}
