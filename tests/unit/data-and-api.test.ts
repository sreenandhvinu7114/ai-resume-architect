import { describe, expect, it } from "vitest";
import { createEmptyVersion, canExportResume, calculateCompletion } from "@/lib/resume/defaults";
import { createBackupPayload, parseAndValidateBackup } from "@/lib/export/json-backup";
import { applyExtractedItemToResume, decorateExtractedItems } from "@/lib/resume/apply-updates";
import { GET as statusGet } from "@/app/api/status/route";
import { POST as chatPost } from "@/app/api/chat/route";
import { POST as extractPost } from "@/app/api/extract/route";

describe("Data model, backup, and API route safety", () => {
  it("requires name and one contact method to export", () => {
    const v = createEmptyVersion();
    expect(canExportResume(v.resume)).toBe(false);
    v.resume = applyExtractedItemToResume(
      v.resume,
      { type: "basics.name", label: "Name", value: "Test User" },
      "manual"
    );
    expect(canExportResume(v.resume)).toBe(false);
    v.resume = applyExtractedItemToResume(
      v.resume,
      { type: "basics.email", label: "Email", value: "test@example.invalid" },
      "manual"
    );
    expect(canExportResume(v.resume)).toBe(true);
    expect(calculateCompletion(v.resume)).toBeGreaterThan(0);
  });

  it("round-trips multi-version JSON backups with Zod validation", () => {
    const v1 = createEmptyVersion("Software");
    const v2 = createEmptyVersion("Data");
    const payload = createBackupPayload([v1, v2], v2.id);
    const parsed = parseAndValidateBackup(JSON.stringify(payload));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.versions.length).toBe(2);
      expect(parsed.data.activeVersionId).toBe(v2.id);
    }

    const bad = parseAndValidateBackup('{"not":"a backup"}');
    expect(bad.ok).toBe(false);
  });

  it("flags conflicts and strips government IDs during extraction decoration", () => {
    let resume = createEmptyVersion().resume;
    resume = applyExtractedItemToResume(
      resume,
      { type: "basics.email", label: "Email", value: "old@example.invalid" },
      "manual"
    );
    const items = decorateExtractedItems(
      resume,
      [
        { type: "basics.email", label: "Email", value: "new@example.invalid", confidence: 0.9 },
        { type: "other", label: "Aadhaar Card", value: "1234 5678 9012", confidence: 0.99 },
      ],
      "sample.pdf"
    );
    expect(items).toHaveLength(1);
    expect(items[0]?.conflictWith).toBe("old@example.invalid");
  });

  it("status route returns non-secret JSON with Cache-Control: no-store", async () => {
    const res = await statusGet();
    expect(res.headers.get("cache-control")).toContain("no-store");
    const json = await res.json();
    expect(typeof json.configured).toBe("boolean");
    expect(typeof json.provider).toBe("string");
    expect(JSON.stringify(json)).not.toContain("GEMINI_API_KEY");
  });

  it("chat & extract routes fail safely with no-store when API key is unset", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const chatRes = await chatPost(
        new Request("http://localhost/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ userMessage: "Hello", resumeSummary: {} }),
        })
      );
      expect(chatRes.status).toBe(503);
      expect(chatRes.headers.get("cache-control")).toContain("no-store");

      const extRes = await extractPost(
        new Request("http://localhost/api/extract", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ fileName: "a.pdf", mode: "text", text: "Sample text content" }),
        })
      );
      expect(extRes.status).toBe(503);
      expect(extRes.headers.get("cache-control")).toContain("no-store");
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });
});
