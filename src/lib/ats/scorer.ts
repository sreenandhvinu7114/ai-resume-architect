import { getDisplayText, type AtsAreaScore, type AtsIssue, type AtsResult, type Resume } from "@/lib/schemas/resume";
import { getTemplateConfig } from "@/lib/templates/config";
import { resumeToPlainText } from "@/lib/resume/defaults";
import { en } from "@/i18n/en";

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "will", "have", "has",
  "are", "you", "our", "not", "but", "can", "all", "into", "more", "about", "who",
  "what", "when", "where", "which", "their", "they", "them", "been", "being", "also",
  "such", "other", "than", "then", "work", "working", "team", "role", "job", "years",
  "year", "experience", "ability", "skills", "skill", "strong", "good", "must", "should",
  "preferred", "required", "plus", "looking", "candidate", "company", "position", "build",
  "building", "help", "support", "across", "using", "used", "within", "through", "make",
  "including", "related", "knowledge", "understanding", "familiarity", "proficiency",
  "excellent", "great", "responsibilities", "requirements", "qualifications", "benefits",
  "equal", "opportunity", "employer", "salary", "full", "time", "part", "remote", "hybrid",
  "apply", "join", "day", "days", "week", "month", "well", "new", "high", "level",
  "degree", "bachelor", "master", "etc", "may", "like", "very", "just", "over", "under",
  "per", "both", "each", "many", "some", "most", "need", "needs", "ensure", "develop",
]);

const ACTION_VERBS = new Set([
  "achieved", "architected", "automated", "built", "collaborated", "created", "decreased",
  "delivered", "designed", "developed", "drove", "engineered", "established", "evaluated",
  "executed", "expanded", "generated", "implemented", "improved", "increased", "initiated",
  "integrated", "launched", "led", "maintained", "managed", "migrated", "modeled",
  "modernized", "optimized", "orchestrated", "organized", "pioneered", "planned", "presented",
  "produced", "published", "reduced", "refactored", "researched", "resolved", "revamped",
  "scaled", "shipped", "simplified", "solved", "spearheaded", "standardized", "streamlined",
  "strengthened", "tested", "trained", "transformed", "upgraded", "validated", "wrote",
]);

const WEAK_STARTERS = [
  "responsible for",
  "worked on",
  "helped with",
  "helped to",
  "assisted with",
  "duties included",
  "tasked with",
  "involved in",
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ""))
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function extractKeywordsFromJd(jobDescription: string, limit = 30): string[] {
  const tokens = tokenize(jobDescription);
  const freq = new Map<string, number>();

  for (const token of tokens) {
    // Keep meaningful tech tokens like c, c++, c#, r, go, sql, aws, api
    if (token.length < 2 && !["c", "r"].includes(token)) continue;
    if (/^\d+$/.test(token)) continue;
    freq.set(token, (freq.get(token) ?? 0) + 1);
  }

  // Also capture capitalized multi-word tech terms or known acronyms from raw JD
  const phraseMatches = jobDescription.match(
    /\b(machine learning|deep learning|data analysis|data science|project management|rest api|graphql|ci\/cd|node\.js|next\.js|react native|tailwind css|power bi|spring boot|google cloud|amazon web services|unit testing|system design|version control|problem solving|public speaking|sql server)\b/gi
  );
  if (phraseMatches) {
    for (const m of phraseMatches) {
      const k = m.toLowerCase();
      freq.set(k, (freq.get(k) ?? 0) + 3);
    }
  }

  // Also detect C / C++ / C# explicitly
  if (/\bc\+\+/i.test(jobDescription)) freq.set("c++", (freq.get("c++") ?? 0) + 3);
  if (/\bc#/i.test(jobDescription)) freq.set("c#", (freq.get("c#") ?? 0) + 3);

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([kw]) => kw);
}

function collectAllBullets(resume: Resume): string[] {
  const bullets: string[] = [];
  for (const e of resume.experience.filter((x) => x.status === "approved")) {
    for (const b of e.bullets) {
      const txt = getDisplayText(b).trim();
      if (txt) bullets.push(txt);
    }
  }
  for (const e of resume.internships.filter((x) => x.status === "approved")) {
    for (const b of e.bullets) {
      const txt = getDisplayText(b).trim();
      if (txt) bullets.push(txt);
    }
  }
  for (const p of resume.projects.filter((x) => x.status === "approved")) {
    for (const b of p.bullets) {
      const txt = getDisplayText(b).trim();
      if (txt) bullets.push(txt);
    }
  }
  return bullets;
}

/**
 * Pure deterministic ATS scoring engine.
 * Same input ALWAYS produces the exact same score and breakdown.
 *
 * Raw weights:
 * - Job keyword & skill match: 35
 * - Section completeness & order: 20
 * - Format & parsing safety: 20
 * - Bullet & writing quality: 15
 * - Length & readability: 10
 *
 * When no JD is provided, keywordMatch is omitted and the remaining 65 points
 * are rescaled cleanly to 100.
 */
export function analyzeResumeAts(resume: Resume, jobDescription = ""): AtsResult {
  const jdClean = jobDescription.trim();
  const hasJd = jdClean.length >= 20;
  const plainText = resumeToPlainText(resume);
  const plainLower = plainText.toLowerCase();
  const issues: AtsIssue[] = [];

  // 1. Keyword match (raw 35)
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  let kwScore = 0;
  const kwNotes: string[] = [];

  if (hasJd) {
    const jdKeywords = extractKeywordsFromJd(jdClean, 28);
    for (const kw of jdKeywords) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, "i");
      if (pattern.test(plainLower)) {
        matchedKeywords.push(kw);
      } else {
        missingKeywords.push(kw);
      }
    }
    const ratio = jdKeywords.length > 0 ? matchedKeywords.length / jdKeywords.length : 0;
    kwScore = Math.round(ratio * 35);
    kwNotes.push(`Matched ${matchedKeywords.length} of ${jdKeywords.length} extracted job keywords.`);
    if (missingKeywords.length > 0 && ratio < 0.7) {
      issues.push({
        severity: ratio < 0.4 ? "high" : "medium",
        area: "keywordMatch",
        message: `Missing ${missingKeywords.length} keywords found in the job description.`,
        fix: `Only if you genuinely have these skills/experience, incorporate relevant terms naturally (e.g., ${missingKeywords.slice(0, 5).join(", ")}).`,
      });
    }
  }

  // 2. Section completeness and order (raw 20)
  let compScore = 0;
  const compNotes: string[] = [];
  const b = resume.basics;
  const hasName = Boolean(getDisplayText(b.name).trim());
  const hasEmail = Boolean(getDisplayText(b.email).trim());
  const hasPhone = Boolean(getDisplayText(b.phone).trim());
  const hasSummary = Boolean(getDisplayText(b.summary).trim());
  const hasEdu = resume.education.some((e) => e.status === "approved");
  const hasSkills =
    resume.skills.technical.some((s) => s.status === "approved") ||
    resume.skills.programmingLanguages.some((s) => s.status === "approved");
  const hasExpOrProjects =
    resume.experience.some((e) => e.status === "approved") ||
    resume.internships.some((e) => e.status === "approved") ||
    resume.projects.some((p) => p.status === "approved");
  const hasExtras =
    resume.certifications.some((c) => c.status === "approved") ||
    resume.achievements.some((a) => a.status === "approved") ||
    resume.workshops.some((w) => w.status === "approved") ||
    resume.publications.some((p) => p.status === "approved") ||
    resume.volunteering.some((v) => v.status === "approved");

  if (hasName) compScore += 4;
  else
    issues.push({
      severity: "high",
      area: "completeness",
      message: "Full name is missing.",
      fix: "Add your full name in Personal Details.",
    });

  if (hasEmail || hasPhone) compScore += 4;
  else
    issues.push({
      severity: "high",
      area: "completeness",
      message: "No contact email or phone number found.",
      fix: "Add at least an email address or phone number.",
    });

  if (hasEmail && hasPhone) compScore += 1;
  if (hasSummary) compScore += 3;
  else
    issues.push({
      severity: "low",
      area: "completeness",
      message: "No summary or objective section.",
      fix: "Add a concise 2–3 line summary highlighting your real focus and strengths.",
    });

  if (hasEdu) compScore += 3;
  else
    issues.push({
      severity: "medium",
      area: "completeness",
      message: "Education section is empty.",
      fix: "Add your degree/course, institution, and completion date.",
    });

  if (hasSkills) compScore += 2;
  else
    issues.push({
      severity: "medium",
      area: "completeness",
      message: "No technical skills or programming languages listed.",
      fix: "Add skills you genuinely know under the Skills section.",
    });

  if (hasExpOrProjects) compScore += 2;
  else
    issues.push({
      severity: "high",
      area: "completeness",
      message: "No work experience, internships, or projects listed.",
      fix: "Add at least one experience, internship, or academic/personal project.",
    });

  if (hasExtras) compScore += 1;
  compScore = Math.min(20, compScore);
  compNotes.push(`Completeness criteria met: ${compScore}/20.`);

  // 3. Format & parsing safety (raw 20)
  const template = getTemplateConfig(resume.meta.templateId);
  let formatScore = 20;
  const formatNotes: string[] = [];
  if (!template.atsSafe) {
    formatScore -= 6;
    formatNotes.push(`Template "${template.name}" uses a two-column layout.`);
    issues.push({
      severity: "medium",
      area: "formatSafety",
      message: `Template "${template.name}" departs from strict single-column ATS formatting.`,
      fix: "Switch to Modern Professional, Minimalist, Software Engineer, or another ATS-Safe template for online portals.",
    });
  } else {
    formatNotes.push(`Template "${template.name}" uses a single-column, real-text ATS-safe structure.`);
  }

  const emailVal = getDisplayText(b.email).trim();
  if (emailVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
    formatScore -= 3;
    issues.push({
      severity: "medium",
      area: "formatSafety",
      message: "Email format looks invalid.",
      fix: "Double-check your email address (example: name@domain.com).",
    });
  }

  // Standard section order check: summary should not be at the very end
  const summaryIdx = resume.meta.sectionOrder.indexOf("summary");
  if (summaryIdx > 2) {
    formatScore -= 2;
    issues.push({
      severity: "low",
      area: "formatSafety",
      message: "Summary section is placed far down the resume.",
      fix: "Move Summary near the top in the Editor or use a template default order.",
    });
  }

  // Check for excessive weird symbols / emojis
  if (/[\u{1F300}-\u{1FAFF}]/u.test(plainText)) {
    formatScore -= 3;
    issues.push({
      severity: "medium",
      area: "formatSafety",
      message: "Emoji or decorative Unicode symbols detected.",
      fix: "Remove emojis so ATS parsers read your text cleanly.",
    });
  }

  formatScore = Math.max(0, formatScore);

  // 4. Bullet & writing quality (raw 15)
  const bullets = collectAllBullets(resume);
  let writingScore = 0;
  const writingNotes: string[] = [];

  if (bullets.length === 0) {
    writingScore = 3;
    writingNotes.push("No bullet points found in experience, internships, or projects.");
    issues.push({
      severity: "medium",
      area: "writingQuality",
      message: "No achievement/project bullets found.",
      fix: "Add concise bullet points describing what you built, did, and achieved.",
    });
  } else {
    const actionStarts = bullets.filter((bl) => {
      const firstWord = bl.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, "") ?? "";
      return ACTION_VERBS.has(firstWord);
    }).length;
    const actionRatio = actionStarts / bullets.length;
    writingScore += Math.round(actionRatio * 7);

    const weakCount = bullets.filter((bl) =>
      WEAK_STARTERS.some((w) => bl.toLowerCase().startsWith(w))
    ).length;
    if (weakCount > 0) {
      writingScore -= Math.min(3, weakCount);
      issues.push({
        severity: "low",
        area: "writingQuality",
        message: `${weakCount} bullet(s) start with passive phrasing (e.g., "Responsible for", "Worked on").`,
        fix: "Replace passive starters with strong action verbs that accurately reflect your contribution.",
      });
    }

    const withNumbers = bullets.filter((bl) => /\d/.test(bl)).length;
    if (withNumbers > 0) {
      writingScore += Math.min(4, Math.round((withNumbers / bullets.length) * 6));
    } else {
      issues.push({
        severity: "low",
        area: "writingQuality",
        message: "No measurable figures found in bullets.",
        fix: "Only if you have real numbers (e.g., users served, coursework scale, speedups), include them. Never invent metrics.",
      });
    }

    const goodLengthCount = bullets.filter((bl) => {
      const words = bl.trim().split(/\s+/).length;
      return words >= 6 && words <= 32;
    }).length;
    writingScore += Math.round((goodLengthCount / bullets.length) * 4);

    writingNotes.push(`${actionStarts}/${bullets.length} bullets start with strong action verbs.`);
    writingNotes.push(`${withNumbers}/${bullets.length} bullets include numbers or scope.`);
  }
  writingScore = Math.max(0, Math.min(15, writingScore));

  // 5. Length & readability (raw 10)
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  let lengthScore = 0;
  const lengthNotes: string[] = [];
  const target = resume.meta.pageTarget;
  const [minIdeal, maxIdeal] = target === 1 ? [180, 620] : [350, 1150];

  if (wordCount >= minIdeal && wordCount <= maxIdeal) {
    lengthScore = 10;
    lengthNotes.push(`Word count (${wordCount}) fits well within a ${target}-page target.`);
  } else if (wordCount < minIdeal) {
    lengthScore = wordCount < 80 ? 3 : 6;
    lengthNotes.push(`Word count (${wordCount}) is relatively brief for a ${target}-page resume.`);
    issues.push({
      severity: "low",
      area: "lengthReadability",
      message: `Resume appears brief (${wordCount} words).`,
      fix: "Add relevant coursework, projects, skills, or accomplishments if you have them.",
    });
  } else {
    lengthScore = wordCount > maxIdeal * 1.35 ? 4 : 7;
    lengthNotes.push(`Word count (${wordCount}) may overflow a ${target}-page resume.`);
    issues.push({
      severity: "medium",
      area: "lengthReadability",
      message: `Resume may exceed your ${target}-page target (${wordCount} words).`,
      fix: `Trim older or repetitive bullets, or switch to a 2-page target in the Editor.`,
    });
  }

  // Assemble areas (rescale to 100 when no JD)
  const nonJdRawTotal = compScore + formatScore + writingScore + lengthScore;
  const scale = hasJd ? 1 : 100 / 65;

  const areas: AtsAreaScore[] = [];
  if (hasJd) {
    areas.push({
      key: "keywordMatch",
      score: kwScore,
      maxScore: 35,
      rawMax: 35,
      notes: kwNotes,
    });
  }
  areas.push(
    {
      key: "completeness",
      score: Math.round(compScore * scale),
      maxScore: Math.round(20 * scale),
      rawMax: 20,
      notes: compNotes,
    },
    {
      key: "formatSafety",
      score: Math.round(formatScore * scale),
      maxScore: Math.round(20 * scale),
      rawMax: 20,
      notes: formatNotes,
    },
    {
      key: "writingQuality",
      score: Math.round(writingScore * scale),
      maxScore: Math.round(15 * scale),
      rawMax: 15,
      notes: writingNotes,
    },
    {
      key: "lengthReadability",
      score: Math.round(lengthScore * scale),
      maxScore: Math.round(10 * scale),
      rawMax: 10,
      notes: lengthNotes,
    }
  );

  const totalScore = Math.max(
    0,
    Math.min(100, hasJd ? kwScore + nonJdRawTotal : Math.round((nonJdRawTotal / 65) * 100))
  );

  return {
    totalScore,
    hasJobDescription: hasJd,
    areas,
    matchedKeywords,
    missingKeywords,
    issues,
    calculatedAt: new Date().toISOString(),
    disclaimer: en.ats.disclaimer,
  };
}
