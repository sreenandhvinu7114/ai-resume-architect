/**
 * Security & privacy sanitization helpers.
 * Never logs personal data, resume text, or API payloads.
 */

export function sanitizeUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  // Reject javascript:, data:, vbscript:, etc.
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
 * Strip likely government ID patterns (Aadhaar, PAN, SSN, passport labels)
 * as a defense-in-depth safeguard on extracted text/items.
 */
const GOV_ID_PATTERNS: RegExp[] = [
  /\b\d{4}\s?\d{4}\s?\d{4}\b/g, // 12-digit Aadhaar-like numbers
  /\b[A-Z]{5}\d{4}[A-Z]\b/g, // Indian PAN format
  /\b\d{3}-\d{2}-\d{4}\b/g, // US SSN format
];

export function redactLikelyGovIds(text: string): {
  text: string;
  redacted: boolean;
} {
  let out = text;
  let redacted = false;
  for (const regex of GOV_ID_PATTERNS) {
    if (regex.test(out)) {
      redacted = true;
      regex.lastIndex = 0;
      out = out.replace(regex, "[REDACTED-ID]");
    }
  }
  return { text: out, redacted };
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
  ];
  if (forbiddenLabels.some((term) => combined.includes(term))) {
    return true;
  }
  return redactLikelyGovIds(value).redacted && /^\s*(\[REDACTED-ID\]|\d[\d\s-]{8,})\s*$/.test(value);
}

export function safeFileName(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "document";
}
