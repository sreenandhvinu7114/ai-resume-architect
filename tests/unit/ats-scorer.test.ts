import { describe, expect, it } from "vitest";
import { analyzeResumeAts, extractKeywordsFromJd } from "@/lib/ats/scorer";
import { createEmptyResume, createTrackedText } from "@/lib/resume/defaults";

function buildFictionalResume() {
  const r = createEmptyResume();
  r.meta.targetRole = "Software Engineer";
  r.meta.experienceLevel = "fresher";
  r.basics.name = createTrackedText("Asha Example");
  r.basics.email = createTrackedText("asha.example@test.invalid");
  r.basics.phone = createTrackedText("+91 90000 00000");
  r.basics.location = createTrackedText("Bengaluru, India");
  r.basics.summary = createTrackedText(
    "Computer science graduate building reliable TypeScript and React web applications with clean tests and accessible interfaces."
  );
  r.education.push({
    id: "edu_1",
    institution: "Example Institute of Technology",
    course: "BSc Computer Science",
    startDate: "2025",
    endDate: "2029",
    grade: "8.8 CGPA",
    source: "manual",
    status: "approved",
  });
  r.skills.programmingLanguages.push(
    createTrackedText("TypeScript"),
    createTrackedText("Python")
  );
  r.skills.technical.push(
    createTrackedText("React"),
    createTrackedText("Next.js"),
    createTrackedText("SQL")
  );
  r.projects.push({
    id: "proj_1",
    name: "Study Tracker Web App",
    techStack: ["TypeScript", "React", "SQL"],
    bullets: [
      createTrackedText(
        "Built a responsive task planner with TypeScript and React used by 40 classmates during exam prep."
      ),
      createTrackedText(
        "Designed SQL queries and tested core scheduling logic with automated unit tests."
      ),
    ],
    source: "manual",
    status: "approved",
  });
  r.certifications.push({
    id: "cert_1",
    name: "Web Accessibility Fundamentals",
    issuer: "Example Academy",
    date: "2026",
    source: "manual",
    status: "approved",
  });
  return r;
}

describe("ATS deterministic scorer", () => {
  it("returns identical results for identical input", () => {
    const resume = buildFictionalResume();
    const jd = "Looking for a Software Engineer with TypeScript, React, Next.js, SQL, Docker, and AWS experience.";
    const a = analyzeResumeAts(resume, jd);
    const b = analyzeResumeAts(resume, jd);
    expect(a.totalScore).toBe(b.totalScore);
    expect(a.matchedKeywords).toEqual(b.matchedKeywords);
    expect(a.missingKeywords).toEqual(b.missingKeywords);
  });

  it("omits keyword match and rescales to 100 when no JD is given", () => {
    const resume = buildFictionalResume();
    const res = analyzeResumeAts(resume, "");
    expect(res.hasJobDescription).toBe(false);
    expect(res.areas.some((a) => a.key === "keywordMatch")).toBe(false);
    expect(res.totalScore).toBeGreaterThan(70);
    expect(res.totalScore).toBeLessThanOrEqual(100);
  });

  it("matches real JD keywords and reports missing ones honestly", () => {
    const resume = buildFictionalResume();
    const jd = "Seeking a React and TypeScript developer skilled in Next.js, SQL, Kubernetes, and GraphQL.";
    const res = analyzeResumeAts(resume, jd);
    expect(res.hasJobDescription).toBe(true);
    expect(res.matchedKeywords).toContain("react");
    expect(res.matchedKeywords).toContain("typescript");
    expect(res.missingKeywords).toContain("kubernetes");
    expect(res.missingKeywords).toContain("graphql");
  });

  it("reduces format safety score on non-ATS-safe creative two-column template", () => {
    const safe = buildFictionalResume();
    safe.meta.templateId = "modern-professional";
    const creative = buildFictionalResume();
    creative.meta.templateId = "creative";

    const safeRes = analyzeResumeAts(safe, "");
    const creativeRes = analyzeResumeAts(creative, "");
    expect(creativeRes.totalScore).toBeLessThan(safeRes.totalScore);
    expect(
      creativeRes.issues.some((i) => i.area === "formatSafety")
    ).toBe(true);
  });

  it("extracts tech tokens like C++ cleanly", () => {
    const kws = extractKeywordsFromJd("Experience with C++, Python, REST API, and SQL.");
    expect(kws).toContain("c++");
    expect(kws).toContain("python");
    expect(kws).toContain("sql");
  });
});
