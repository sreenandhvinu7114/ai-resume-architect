import { describe, expect, it } from "vitest";
import {
  DEFAULT_ATS_WEIGHTS,
  analyzeResumeAts,
  extractQualificationsSplit,
} from "@/lib/ats/scorer";
import { compareResumeVersions } from "@/lib/resume/compare";
import { createEmptyVersion, createTrackedText } from "@/lib/resume/defaults";
import { RESUME_LANGUAGES, getResumeLanguagePack } from "@/lib/i18n/languages";
import { evaluateInterviewAnswerLocally } from "@/lib/interview/rubric";
import { resolveProviderFromEnv } from "@/lib/ai/registry";

describe("AI Resume Architect 2.0 modules integration", () => {
  it("uses configurable ATS 2.0 weights summing to 100 and splits required vs preferred qualifications", () => {
    const sum = Object.values(DEFAULT_ATS_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBe(100);

    const jd = `
      Required qualifications:
      - Experience with TypeScript and React
      - Knowledge of SQL databases
      Preferred qualifications:
      - Familiarity with Docker or Kubernetes
    `;
    const split = extractQualificationsSplit(jd);
    expect(split.required.length).toBeGreaterThanOrEqual(2);
    expect(split.preferred.length).toBeGreaterThanOrEqual(1);

    const v = createEmptyVersion();
    v.resume.basics.name = createTrackedText("Asha Test");
    v.resume.basics.email = createTrackedText("asha@test.invalid");
    const res = analyzeResumeAts(v.resume, jd);
    expect(res.detailedBreakdown.keywordRelevance.max).toBe(30);
    expect(res.detailedBreakdown.skillsAlignment.max).toBe(25);
    expect(res.detailedBreakdown.experienceRelevance.max).toBe(20);
    expect(res.detailedBreakdown.educationQualifications.max).toBe(10);
    expect(res.detailedBreakdown.documentStructure.max).toBe(10);
    expect(res.detailedBreakdown.readability.max).toBe(5);
  });

  it("compares two resume versions deterministically", () => {
    const a = createEmptyVersion("Base");
    const b = createEmptyVersion("Tailored");
    a.resume.skills.technical.push(createTrackedText("React"));
    b.resume.skills.technical.push(createTrackedText("React"), createTrackedText("SQL"));
    b.resume.basics.summary = createTrackedText("Focused summary");

    const diff = compareResumeVersions(a, b);
    expect(diff.summaryChanged).toBe(true);
    expect(diff.skillsAdded).toEqual(["SQL"]);
    expect(diff.skillsRemoved).toEqual([]);
  });

  it("supports all 8 target resume languages with Arabic RTL", () => {
    const codes = RESUME_LANGUAGES.map((l) => l.code);
    expect(codes).toEqual(["en", "ml", "ta", "hi", "fr", "de", "es", "ar"]);
    expect(getResumeLanguagePack("ar").dir).toBe("rtl");
    expect(getResumeLanguagePack("ml").sections.education.length).toBeGreaterThan(0);
  });

  it("evaluates interview answers with STAR detection and advisory disclaimer", () => {
    const evalRes = evaluateInterviewAnswerLocally(
      "Tell me about a project challenge you solved.",
      "During my final semester project, our team needed to fix slow search queries. I built a new SQL index and tested it against 500 sample rows, reducing lookup time from 2 seconds to 0.2 seconds."
    );
    expect(evalRes.starDetected.situation).toBe(true);
    expect(evalRes.starDetected.task).toBe(true);
    expect(evalRes.starDetected.action).toBe(true);
    expect(evalRes.starDetected.result).toBe(true);
    expect(evalRes.overallScore).toBeGreaterThanOrEqual(70);
    expect(evalRes.disclaimer.toLowerCase()).toContain("advisory");
  });

  it("resolves AI provider strictly from server env configuration", () => {
    const prev = process.env.AI_PROVIDER;
    try {
      process.env.AI_PROVIDER = "none";
      expect(resolveProviderFromEnv().name).toBe("none");
      process.env.AI_PROVIDER = "vertex-ai";
      expect(resolveProviderFromEnv().capabilities.commercialConsumerEligible).toBe(true);
      process.env.AI_PROVIDER = "gemini-developer";
      expect(resolveProviderFromEnv().capabilities.commercialConsumerEligible).toBe(false);
    } finally {
      if (prev !== undefined) process.env.AI_PROVIDER = prev;
      else delete process.env.AI_PROVIDER;
    }
  });
});
