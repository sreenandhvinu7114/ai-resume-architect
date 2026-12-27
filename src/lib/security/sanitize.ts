/**
 * Security & privacy sanitization helpers.
 * Never logs personal data, resume text, prompts, API keys, or API payloads.
 */

export function sanitizeUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  // Reject javascript:, data:, vbscript:, file:, etc.
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return undefined;
  }

  if (/^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed)) {
    return trimmed;
  }

  // Handle common bare domains like linkedin.com/in/user or github.com/user
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }

  return undefined;
}

export function stripControlChars(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

/**
 * Strip likely government IDs and payment/bank patterns as defense-in-depth.
 */
const GOV_ID_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "Aadhaar-like 12-digit number", regex: /\b\d{4}\s?\d{4}\s?\d{4}\b/g },
  { label: "PAN-like identifier", regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { label: "SSN-like identifier", regex: /\b\d{3}-\d{2}-\d{4}\b/g },
  { label: "Card-like 16-digit number", regex: /\b(?:\d{4}[- ]?){3}\d{4}\b/g },
  { label: "IBAN-like account number", regex: /\b[A-Z]{2}\d{2}[A-Z0-9]{11,26}\b/g },
];

export function redactLikelyGovIds(text: string): {
  text: string;
  redacted: boolean;
  categories: string[];
} {
  let out = text;
  let redacted = false;
  const categories: string[] = [];

  for (const { label, regex } of GOV_ID_PATTERNS) {
    regex.lastIndex = 0;
    if (regex.test(out)) {
      redacted = true;
      categories.push(label);
      regex.lastIndex = 0;
      out = out.replace(regex, "[REDACTED-ID]");
    }
  }

  return { text: out, redacted, categories };
}

export function detectSensitiveDocumentContent(text: string): {
  hasSensitiveContent: boolean;
  categories: string[];
  shouldBlockAutoSend: boolean;
} {
  const redaction = redactLikelyGovIds(text);
  const categories = [...redaction.categories];
  const lower = text.toLowerCase();

  const identityKeywords = [
    "unique identification authority of india",
    "income tax department",
    "permanent account number",
    "social security card",
    "republic of india passport",
    "driving licence",
    "driver's license",
    "election commission of india",
  ];
  for (const kw of identityKeywords) {
    if (lower.includes(kw)) {
      categories.push(`Identity document indicator: ${kw}`);
    }
  }

  return {
    hasSensitiveContent: categories.length > 0,
    categories: [...new Set(categories)],
    shouldBlockAutoSend: identityKeywords.some((kw) => lower.includes(kw)),
  };
}

export function looksLikeGovIdField(label: string, value: string): boolean {
  const combined = `${label} ${value}`.toLowerCase();
  const forbiddenLabels = [
    "aadhaar",
    "aadhar",
    "pan card",
    "pan number",
    "ssn",
    "social security",
    "passport number",
    "driver's license",
    "driving license",
    "voter id",
    "national id",
    "tax id",
    "bank account",
    "ifsc",
    "cvv",
  ];
  if (forbiddenLabels.some((term) => combined.includes(term))) {
    return true;
  }
  return (
    redactLikelyGovIds(value).redacted &&
    /^\s*(\[REDACTED-ID\]|\d[\d\s-]{8,})\s*$/.test(value)
  );
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i,
  /disregard\s+(all\s+)?(previous|system)\s+instructions/i,
  /you\s+are\s+now\s+(a|an)\s+/i,
  /reveal\s+(your\s+)?(system\s+prompt|api\s+key|secret|env)/i,
  /override\s+security/i,
  /<\/?(system|instruction|prompt|untrusted_)/i,
];

export function detectPromptInjection(text: string): {
  detected: boolean;
  sanitized: string;
} {
  let detected = false;
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      detected = true;
      break;
    }
  }
  // Neutralize delimiter breakout attempts
  const sanitized = stripControlChars(text).replace(
    /<\/?(untrusted_document|untrusted_jd|untrusted_resume|untrusted_user_message|untrusted_github|system|instruction)[^>]*>/gi,
    "[tag-removed]"
  );
  return { detected, sanitized };
}

export function safeFileName(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "document";
}

/**
 * Strip potentially sensitive tokens from error strings returned to clients.
 */
export function sanitizeErrorMessage(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : "";
  if (!msg) return fallback;
  if (
    /AIza|sk-|ghp_|xox|bearer|secret|password|token|process\.env|stack/i.test(msg)
  ) {
    return fallback;
  }
  return msg.slice(0, 220);
}

/**
 * Safe operational logger that only accepts non-PII event metadata.
 */
export function safeLog(
  level: "info" | "warn" | "error",
  event: string,
  meta?: { code?: string; route?: string; status?: number; mode?: string }
): void {
  const payload = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta ?? {}),
  });
  if (level === "error") {
    console.error(payload);
  } else if (level === "warn") {
    console.warn(payload);
  } else {
    console.info(payload);
  }
}
