import { describe, expect, it } from "vitest";
import {
  detectFileKindFromBytes,
  validateUploadBytes,
} from "@/lib/security/file-validate";
import {
  looksLikeGovIdField,
  redactLikelyGovIds,
  sanitizeUrl,
} from "@/lib/security/sanitize";
import {
  __resetRateLimitForTests,
  checkRateLimit,
} from "@/lib/security/rate-limit";

describe("Security & validation helpers", () => {
  it("validates PDF, PNG, JPEG, WEBP, and DOCX magic bytes", () => {
    expect(detectFileKindFromBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe("pdf");
    expect(
      detectFileKindFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    ).toBe("png");
    expect(detectFileKindFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(detectFileKindFromBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe("docx");
    expect(
      detectFileKindFromBytes(
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])
      )
    ).toBe("webp");
  });

  it("rejects mismatched extension vs file bytes", () => {
    const fakePdf = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const res = validateUploadBytes("resume.pdf", fakePdf);
    expect(res.ok).toBe(false);
    expect(res.error).toBe("invalidFileType");
  });

  it("rejects empty files", () => {
    const res = validateUploadBytes("empty.pdf", new Uint8Array([]));
    expect(res.ok).toBe(false);
    expect(res.error).toBe("emptyFile");
  });

  it("sanitizes unsafe URLs and normalizes bare domains", () => {
    expect(sanitizeUrl("javascript:alert(1)")).toBeUndefined();
    expect(sanitizeUrl("data:text/html,hi")).toBeUndefined();
    expect(sanitizeUrl("github.com/example-user")).toBe("https://github.com/example-user");
    expect(sanitizeUrl("https://example.org/portfolio")).toBe("https://example.org/portfolio");
  });

  it("detects and redacts government ID patterns", () => {
    const redacted = redactLikelyGovIds("Sample ID 1234 5678 9012 and ABCDE1234F");
    expect(redacted.redacted).toBe(true);
    expect(redacted.text).not.toContain("1234 5678 9012");
    expect(redacted.text).not.toContain("ABCDE1234F");
    expect(looksLikeGovIdField("Aadhaar Number", "1234 5678 9012")).toBe(true);
    expect(looksLikeGovIdField("SSN", "123-45-6789")).toBe(true);
    expect(looksLikeGovIdField("Degree", "BSc Computer Science")).toBe(false);
  });

  it("enforces per-IP rate limits", () => {
    __resetRateLimitForTests();
    expect(checkRateLimit("ip-a", 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit("ip-a", 2, 10_000).allowed).toBe(true);
    const blocked = checkRateLimit("ip-a", 2, 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(checkRateLimit("ip-b", 2, 10_000).allowed).toBe(true);
  });
});
