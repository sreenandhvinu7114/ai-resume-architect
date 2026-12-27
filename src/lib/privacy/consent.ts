import crypto from "node:crypto";

export interface ConsentTokenPayload {
  v: 1;
  nonce: string;
  provider: string;
  purposes: string[];
  ageConfirmed: true;
  iat: number;
  exp: number;
}

const DEFAULT_TTL_SECONDS = 3600; // 1 hour short-lived session token

// Ephemeral fallback secret per process when CONSENT_SECRET is unset (dev / single instance).
// Multi-instance serverless deployments MUST set CONSENT_SECRET in env vars.
let ephemeralSecret: string | null = null;

function getSigningSecret(): string {
  const configured = process.env.CONSENT_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (!ephemeralSecret) {
    ephemeralSecret = crypto.randomBytes(32).toString("hex");
  }
  return ephemeralSecret;
}

export function isConsentSecretPersistent(): boolean {
  const configured = process.env.CONSENT_SECRET?.trim();
  return Boolean(configured && configured.length >= 16);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64").toString("utf8");
}

function sign(data: string): string {
  return base64UrlEncode(
    crypto.createHmac("sha256", getSigningSecret()).update(data).digest()
  );
}

export function issueConsentToken(params: {
  provider: string;
  purposes: string[];
  ageConfirmed: boolean;
  ttlSeconds?: number;
}): { token: string; payload: ConsentTokenPayload } {
  if (!params.ageConfirmed) {
    throw new Error("Age confirmation (18+) is required before issuing consent.");
  }

  const now = Math.floor(Date.now() / 1000);
  const ttl =
    params.ttlSeconds ??
    (Number(process.env.CONSENT_TTL_SECONDS) || DEFAULT_TTL_SECONDS);

  const payload: ConsentTokenPayload = {
    v: 1,
    nonce: crypto.randomBytes(12).toString("hex"),
    provider: params.provider,
    purposes: [...new Set(params.purposes)].slice(0, 12),
    ageConfirmed: true,
    iat: now,
    exp: now + Math.max(60, Math.min(86_400, ttl)),
  };

  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = sign(encodedPayload);
  return { token: `${encodedPayload}.${signature}`, payload };
}

export function verifyConsentToken(
  token: string | null | undefined,
  expectedProvider?: string
): { valid: true; payload: ConsentTokenPayload } | { valid: false; reason: string } {
  if (!token || typeof token !== "string") {
    return {
      valid: false,
      reason: "Explicit AI processing consent is required before sending data to an AI provider.",
    };
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false, reason: "Malformed consent token." };
  }

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return { valid: false, reason: "Malformed consent token." };
  }

  const expectedSig = sign(encodedPayload);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: "Invalid or expired consent token signature." };
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as ConsentTokenPayload;
    if (
      parsed.v !== 1 ||
      parsed.ageConfirmed !== true ||
      typeof parsed.exp !== "number" ||
      typeof parsed.provider !== "string"
    ) {
      return { valid: false, reason: "Invalid consent token payload." };
    }

    const now = Math.floor(Date.now() / 1000);
    if (parsed.exp <= now) {
      return { valid: false, reason: "AI consent token has expired. Please re-confirm consent." };
    }

    if (expectedProvider && parsed.provider !== expectedProvider) {
      return {
        valid: false,
        reason: "AI provider changed since consent was granted. Please re-confirm consent.",
      };
    }

    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, reason: "Unable to decode consent token." };
  }
}

export const CONSENT_HEADER_NAME = "x-consent-token";

export function verifyRequestConsent(
  request: Request,
  expectedProvider?: string
): { valid: true; payload: ConsentTokenPayload } | { valid: false; reason: string } {
  const token = request.headers.get(CONSENT_HEADER_NAME);
  return verifyConsentToken(token, expectedProvider);
}
