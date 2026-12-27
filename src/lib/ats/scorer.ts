import { getDisplayText, type AtsAreaScore, type AtsIssue, type AtsResult, type Resume } from "@/lib/schemas/resume";
import { getTemplateConfig } from "@/lib/templates/config";
import { resumeToPlainText } from "@/lib/resume/defaults";
import { en } from "@/i18n/en";

export interface AtsWeights {
  keywordRelevance: number;
  skillsAlignment: number;
  experienceRelevance: number;
  educationQualifications: number;
  documentStructure: number;
  readability: number;
}

/**
 * Default explainable ATS 2.0 weighting (sums to 100):
 * Keyword relevance 30% | Skills alignment 25% | Experience relevance 20%
 * Education & qualifications 10% | Document structure 10% | Readability 5%
 */
export const DEFAULT_ATS_WEIGHTS: AtsWeights = {
  keywordRelevance: 30,
  skillsAlignment: 25,
  experienceRelevance: 20,
  educationQualifications: 10,
  documentStructure: 10,
  readability: 5,
};

export interface AtsDetailedBreakdown {
  keywordRelevance: { score: number; max: number; note: string };
  skillsAlignment: { score: number; max: number; note: string };
  experienceRelevance: { score: number; max: number; note: string };
  educationQualifications: { score: number; max: number; note: string };
  documentStructure: { score: number; max: number; note: string };
  readability: { score: number; max: number; note: string };
}

export interface AtsExtendedResult extends AtsResult {
  weights: AtsWeights;
  detailedBreakdown: AtsDetailedBreakdown;
  requiredQualifications: string[];
  preferredQualifications: string[];
}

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
    if (token.length < 2 && !["c", "r"].includes(token)) continue;
    if (/^\d+$/.test(token)) continue;
    freq.set(token, (freq.get(token) ?? 0) + 1);
  }

  const phraseMatches = jobDescription.match(
    /\b(machine learning|deep learning|data analysis|data science|project management|rest api|graphql|ci\/cd|node\.js|next\.js|react native|tailwind css|power bi|spring boot|google cloud|amazon web services|unit testing|system design|version control|problem solving|public speaking|sql server)\b/gi
  );
  if (phraseMatches) {
    for (const m of phraseMatches) {
      const k = m.toLowerCase();
      freq.set(k, (freq.get(k) ?? 0) + 3);
    }
  }

  if (/\bc\+\+/i.test(jobDescription)) freq.set("c++", (freq.get("c++") ?? 0) + 3);
  if (/\bc#/i.test(jobDescription)) freq.set("c#", (freq.get("c#") ?? 0) + 3);

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([kw]) => kw);
}

export function extractQualificationsSplit(jobDescription: string): {
  required: string[];
  preferred: string[];
} {
  const lines = jobDescription
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((l) => l.length >= 8 && l.length <= 220);

  const required: string[] = [];
  const preferred: string[] = [];
  let mode: "none" | "req" | "pref" = "none";

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (/preferred|nice to have|bonus|plus\b|optional/.test(lower)) {
      mode = "pref";
      if (line.length > 22) preferred.push(line);
      continue;
    }
    if (/required|must have|requirements|qualifications|minimum/.test(lower)) {
      mode = "req";
      if (line.length > 22) required.push(line);
      continue;
    }
    if (mode === "pref" && preferred.length < 10) {
      preferred.push(line);
    } else if (mode === "req" && required.length < 12) {
      required.push(line);
    }
  }

  return { required, preferred };
}

function collectAllBullets(resume: Resume): string[] {
  const bullets: string[] = [];
  for (const e of [...resume.experience, ...resume.internships].filter((x) => x.status === "approved")) {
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
 * Pure deterministic, explainable ATS scoring engine (v2.0).
 * Same input ALWAYS produces the exact same score and breakdown.
 * Never uses an LLM to arbitrarily invent numeric scores.
 */
export function analyzeResumeAts(
  resume: Resume,
  jobDescription = "",
  weights: AtsWeights = DEFAULT_ATS_WEIGHTS
): AtsExtendedResult {
  const jdClean = jobDescription.trim();
  const hasJd = jdClean.length >= 20;
  const plainText = resumeToPlainText(resume);
  const plainLower = plainText.toLowerCase();
  const issues: AtsIssue[] = [];

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  const qualSplit = hasJd
    ? extractQualificationsSplit(jdClean)
    : { required: [], preferred: [] };

  // 1. Keyword Relevance (default 30%)
  let kwRatio = 0;
  if (hasJd) {
    const jdKeywords = extractKeywordsFromJd(jdClean, 28);
    for (const kw of jdKeywords) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, "i");
      if (pattern.test(plainLower)) matchedKeywords.push(kw);
      else missingKeywords.push(kw);
    }
    kwRatio = jdKeywords.length > 0 ? matchedKeywords.length / jdKeywords.length : 0;
    if (missingKeywords.length > 0 && kwRatio < 0.7) {
      issues.push({
        severity: kwRatio < 0.4 ? "high" : "medium",
        area: "keywordMatch",
        message: `Missing ${missingKeywords.length} keywords found in the job description.`,
        fix: `Only if you genuinely have these skills/experience, incorporate relevant terms naturally (e.g., ${missingKeywords.slice(0, 5).join(", ")}).`,
      });
    }
  }

  // 2. Skills Alignment (default 25%)
  const approvedSkills = [
    ...resume.skills.programmingLanguages,
    ...resume.skills.technical,
    ...resume.skills.soft,
  ]
    .filter((s) => s.status === "approved")
    .map(getDisplayText)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  let skillsRatio = 0;
  if (approvedSkills.length === 0) {
    issues.push({
      severity: "medium",
      area: "completeness",
      message: "No skills listed.",
      fix: "Add genuine programming languages, tools, and domain skills in the Skills section.",
    });
  } else if (hasJd) {
    const jdLower = jdClean.toLowerCase();
    const aligned = approvedSkills.filter((sk) => jdLower.includes(sk)).length;
    skillsRatio = Math.min(1, aligned / Math.max(3, Math.min(approvedSkills.length, 10)) + 0.25);
  } else {
    skillsRatio = Math.min(1, approvedSkills.length / 8);
  }

  // 3. Experience & Project Relevance (default 20%)
  const bullets = collectAllBullets(resume);
  const expCount =
    resume.experience.filter((e) => e.status === "approved").length +
    resume.internships.filter((e) => e.status === "approved").length +
    resume.projects.filter((p) => p.status === "approved").length;

  let expRatio = 0;
  if (expCount === 0) {
    issues.push({
      severity: "high",
      area: "completeness",
      message: "No work experience, internships, or projects listed.",
      fix: "Add at least one experience, internship, or academic/personal project.",
    });
  } else {
    const actionStarts = bullets.filter((bl) => {
      const firstWord = bl.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, "") ?? "";
      return ACTION_VERBS.has(firstWord);
    }).length;
    const weakCount = bullets.filter((bl) =>
      WEAK_STARTERS.some((w) => bl.toLowerCase().startsWith(w))
    ).length;
    const withNumbers = bullets.filter((bl) => /\d/.test(bl)).length;

    const actionScore = bullets.length > 0 ? actionStarts / bullets.length : 0.2;
    const metricBonus = withNumbers > 0 ? Math.min(0.2, withNumbers * 0.05) : 0;
    const weakPenalty = Math.min(0.25, weakCount * 0.08);
    expRatio = Math.max(0.15, Math.min(1, 0.45 + actionScore * 0.35 + metricBonus - weakPenalty));

    if (weakCount > 0) {
      issues.push({
        severity: "low",
        area: "writingQuality",
        message: `${weakCount} bullet(s) start with passive phrasing (e.g., "Responsible for", "Worked on").`,
        fix: "Replace passive starters with strong, accurate action verbs.",
      });
    }
    if (withNumbers === 0 && bullets.length > 0) {
      issues.push({
        severity: "low",
        area: "writingQuality",
        message: "No measurable figures found in bullets.",
        fix: "Only if you have real numbers (users, scale, latency, scope), include them. Never invent metrics.",
      });
    }
  }

  // 4. Education & Qualifications (default 10%)
  const eduCount = resume.education.filter((e) => e.status === "approved").length;
  const certCount = resume.certifications.filter((c) => c.status === "approved").length;
  let eduRatio = eduCount > 0 ? 0.8 : 0;
  if (certCount > 0) eduRatio = Math.min(1, eduRatio + 0.2);
  if (eduCount === 0) {
    issues.push({
      severity: "medium",
      area: "completeness",
      message: "Education section is empty.",
      fix: "Add your degree/course, institution, and expected or actual completion date.",
    });
  }

  // 5. Document Structure & Parsing Safety (default 10%)
  const template = getTemplateConfig(resume.meta.templateId);
  let structRatio = 1;
  const b = resume.basics;
  const hasName = Boolean(getDisplayText(b.name).trim());
  const hasEmail = Boolean(getDisplayText(b.email).trim());
  const hasPhone = Boolean(getDisplayText(b.phone).trim());

  if (!hasName) {
    structRatio -= 0.25;
    issues.push({
      severity: "high",
      area: "completeness",
      message: "Full name is missing.",
      fix: "Add your full name in Personal Details.",
    });
  }
  if (!hasEmail && !hasPhone) {
    structRatio -= 0.25;
    issues.push({
      severity: "high",
      area: "completeness",
      message: "No contact email or phone number found.",
      fix: "Add at least an email address or phone number.",
    });
  }
  if (!template.atsSafe) {
    structRatio -= 0.35;
    issues.push({
      severity: "medium",
      area: "formatSafety",
      message: `Template "${template.name}" departs from strict single-column ATS formatting.`,
      fix: "Switch to Modern Professional, Minimalist, Software Engineer, or another ATS-Safe template for online portals.",
    });
  }
  const emailVal = getDisplayText(b.email).trim();
  if (emailVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
    structRatio -= 0.15;
    issues.push({
      severity: "medium",
      area: "formatSafety",
      message: "Email format looks invalid.",
      fix: "Double-check your email address (example: name@domain.com).",
    });
  }
  if (/[\u{1F300}-\u{1FAFF}]/u.test(plainText)) {
    structRatio -= 0.2;
    issues.push({
      severity: "medium",
      area: "formatSafety",
      message: "Emoji or decorative Unicode symbols detected.",
      fix: "Remove emojis so ATS parsers read your text cleanly.",
    });
  }
  structRatio = Math.max(0, structRatio);

  // 6. Readability & Length (default 5%)
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const target = resume.meta.pageTarget;
  const [minIdeal, maxIdeal] = target === 1 ? [160, 620] : [320, 1150];
  let readRatio = 1;
  if (wordCount < minIdeal) {
    readRatio = wordCount < 70 ? 0.3 : 0.65;
    issues.push({
      severity: "low",
      area: "lengthReadability",
      message: `Resume appears brief (${wordCount} words).`,
      fix: "Add relevant coursework, projects, skills, or accomplishments if you genuinely have them.",
    });
  } else if (wordCount > maxIdeal) {
    readRatio = wordCount > maxIdeal * 1.35 ? 0.4 : 0.7;
    issues.push({
      severity: "medium",
      area: "lengthReadability",
      message: `Resume may exceed your ${target}-page target (${wordCount} words).`,
      fix: "Trim older or repetitive bullets, or switch to a 2-page target in the Editor.",
    });
  }

  const totalNonJdWeight =
    weights.skillsAlignment +
    weights.experienceRelevance +
    weights.educationQualifications +
    weights.documentStructure +
    weights.readability;
  const scale = hasJd ? 1 : 100 / Math.max(1, totalNonJdWeight);

  const kwScore = hasJd ? Math.round(kwRatio * weights.keywordRelevance) : 0;
  const skScore = Math.round(skillsRatio * weights.skillsAlignment * scale);
  const expScore = Math.round(expRatio * weights.experienceRelevance * scale);
  const eduScore = Math.round(eduRatio * weights.educationQualifications * scale);
  const stScore = Math.round(structRatio * weights.documentStructure * scale);
  const rdScore = Math.round(readRatio * weights.readability * scale);

  const totalScore = Math.max(
    0,
    Math.min(100, (hasJd ? kwScore : 0) + skScore + expScore + eduScore + stScore + rdScore)
  );

  // Build backward-compatible 5-area array for existing UI components
  const areas: AtsAreaScore[] = [];
  if (hasJd) {
    areas.push({
      key: "keywordMatch",
      score: kwScore,
      maxScore: weights.keywordRelevance,
      rawMax: weights.keywordRelevance,
      notes: [`Matched ${matchedKeywords.length} job description keywords.`],
    });
  }
  areas.push(
    {
      key: "completeness",
      score: Math.round((skillsRatio * weights.skillsAlignment + eduRatio * weights.educationQualifications) * scale),
      maxScore: Math.round((weights.skillsAlignment + weights.educationQualifications) * scale),
      rawMax: weights.skillsAlignment + weights.educationQualifications,
      notes: [`${approvedSkills.length} approved skills, ${eduCount} education, ${certCount} certification(s).`],
    },
    {
      key: "formatSafety",
      score: stScore,
      maxScore: Math.round(weights.documentStructure * scale),
      rawMax: weights.documentStructure,
      notes: [template.atsSafe ? `Template "${template.name}" is single-column ATS-safe.` : `Template "${template.name}" uses a two-column styled layout.`],
    },
    {
      key: "writingQuality",
      score: expScore,
      maxScore: Math.round(weights.experienceRelevance * scale),
      rawMax: weights.experienceRelevance,
      notes: [`Evaluated ${bullets.length} bullet(s) across ${expCount} experience/project entries.`],
    },
    {
      key: "lengthReadability",
      score: rdScore,
      maxScore: Math.round(weights.readability * scale),
      rawMax: weights.readability,
      notes: [`Word count: ${wordCount} (${target}-page target).`],
    }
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
    weights,
    detailedBreakdown: {
      keywordRelevance: {
        score: kwScore,
        max: hasJd ? weights.keywordRelevance : 0,
        note: hasJd
          ? `Matched ${matchedKeywords.length} / ${matchedKeywords.length + missingKeywords.length} extracted keywords.`
          : "Omitted (no job description provided); remaining weights rescaled to 100.",
      },
      skillsAlignment: {
        score: skScore,
        max: Math.round(weights.skillsAlignment * scale),
        note: `${approvedSkills.length} approved skill(s) evaluated.`,
      },
      experienceRelevance: {
        score: expScore,
        max: Math.round(weights.experienceRelevance * scale),
        note: `${expCount} experience/internship/project entry(s), ${bullets.length} bullet(s).`,
      },
      educationQualifications: {
        score: eduScore,
        max: Math.round(weights.educationQualifications * scale),
        note: `${eduCount} education entry(s), ${certCount} certification(s).`,
      },
      documentStructure: {
        score: stScore,
        max: Math.round(weights.documentStructure * scale),
        note: template.atsSafe ? "Single-column ATS-safe layout." : "Two-column styled layout (reduced parsing safety).",
      },
      readability: {
        score: rdScore,
        max: Math.round(weights.readability * scale),
        note: `${wordCount} words for ${target}-page target.`,
      },
    },
    requiredQualifications: qualSplit.required,
    preferredQualifications: qualSplit.preferred,
  };
}
