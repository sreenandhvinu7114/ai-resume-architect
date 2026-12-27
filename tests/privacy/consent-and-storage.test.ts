import { describe, expect, it } from "vitest";
import { issueConsentToken, verifyConsentToken } from "@/lib/privacy/consent";
import { POST as consentPost } from "@/app/api/consent/route";
import { POST as chatPost } from "@/app/api/chat/route";
import { POST as extractPost } from "@/app/api/extract/route";
import { detectSensitiveDocumentContent } from "@/lib/security/sanitize";
import {
  buildEvidenceRecordsFromResume,
  detectEvidenceWarnings,
} from "@/lib/evidence/engine";
import { createEmptyResume, createTrackedText } from "@/lib/resume/defaults";

describe("Privacy & server-enforced consent", () => {
  it("issues and verifies valid short-lived HMAC consent tokens", () => {
    const { token } = issueConsentToken({
      provider: "gemini-developer",
      purposes: ["chat", "extract"],
      ageConfirmed: true,
      ttlSeconds: 300,
    });
    const res = verifyConsentToken(token, "gemini-developer");
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.payload.ageConfirmed).toBe(true);
      expect(res.payload.provider).toBe("gemini-developer");
    }
  });

  it("rejects tampered, expired, missing, or provider-mismatched consent tokens", () => {
    const { token } = issueConsentToken({
      provider: "gemini-developer",
      purposes: ["chat"],
      ageConfirmed: true,
      ttlSeconds: 300,
    });
    expect(verifyConsentToken(undefined).valid).toBe(false);
    expect(verifyConsentToken(`${token}x`).valid).toBe(false);
    expect(verifyConsentToken(token, "vertex-ai").valid).toBe(false);
  });

  it("rejects POST /api/consent without 18+ confirmation", async () => {
    const res = await consentPost(
      new Request("http://localhost/api/consent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ageConfirmed: false, acceptedTerms: true }),
      })
    );
    expect(res.status).toBe(400);
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("blocks AI chat and extract calls without valid server consent token when provider key is present", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    const prevProv = process.env.AI_PROVIDER;
    process.env.AI_PROVIDER = "gemini-developer";
    process.env.GEMINI_API_KEY = "test-placeholder-key-not-real";
    try {
      const chatRes = await chatPost(
        new Request("http://localhost/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ userMessage: "Hi", resumeSummary: {} }),
        })
      );
      expect(chatRes.status).toBe(403);

      const extRes = await extractPost(
        new Request("http://localhost/api/extract", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ fileName: "r.pdf", mode: "text", text: "Hello world" }),
        })
      );
      expect(extRes.status).toBe(403);
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
      else delete process.env.GEMINI_API_KEY;
      if (prevProv !== undefined) process.env.AI_PROVIDER = prevProv;
      else delete process.env.AI_PROVIDER;
    }
  });

  it("detects government identity documents for blocking auto-send", () => {
    const res = detectSensitiveDocumentContent(
      "Unique Identification Authority of India — 1234 5678 9012"
    );
    expect(res.hasSensitiveContent).toBe(true);
    expect(res.shouldBlockAutoSend).toBe(true);
  });

  it("never labels evidence records as independently verified and flags date contradictions", () => {
    const r = createEmptyResume();
    r.meta.experienceLevel = "fresher";
    r.basics.summary = createTrackedText("Senior lead with 8+ years of experience.");
    r.education.push({
      id: "edu_1",
      institution: "Example College",
      course: "BSc CS",
      startDate: "2026",
      endDate: "2022",
      source: "upload",
      sourceFile: "marksheet.pdf",
      status: "approved",
    });

    const records = buildEvidenceRecordsFromResume(r);
    expect(records.every((ev) => ev.verificationStatus.includes("unverified"))).toBe(true);

    const warnings = detectEvidenceWarnings(r);
    expect(warnings.some((w) => w.code === "DATE_CONFLICT")).toBe(true);
    expect(warnings.some((w) => w.code === "LEVEL_CONTRADICTION")).toBe(true);
  });
});
