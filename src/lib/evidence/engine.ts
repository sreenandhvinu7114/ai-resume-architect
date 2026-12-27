import { getDisplayText, type Resume } from "@/lib/schemas/resume";
import type {
  EvidenceRecord,
  EvidenceWarning,
} from "@/lib/schemas/evidence";
import { createId } from "@/lib/resume/defaults";

/**
 * Derives structured evidence records strictly from the active resume object.
 * Never claims independent verification when only extraction or user declaration occurred.
 */
export function buildEvidenceRecordsFromResume(resume: Resume): EvidenceRecord[] {
  const records: EvidenceRecord[] = [];

  const toVerification = (source: "chat" | "upload" | "manual") =>
    source === "upload"
      ? ("extracted_from_source_unverified" as const)
      : ("user_declared_unverified" as const);

  const toSourceType = (source: "chat" | "upload" | "manual") =>
    source === "upload"
      ? ("upload" as const)
      : source === "chat"
        ? ("user_description" as const)
        : ("manual" as const);

  const toConfirmation = (status: "pending" | "approved" | "rejected") =>
    status === "approved"
      ? ("confirmed" as const)
      : status === "rejected"
        ? ("rejected" as const)
        : ("awaiting_confirmation" as const);

  for (const edu of resume.education) {
    records.push({
      id: createId("ev"),
      claim: `${edu.course} at ${edu.institution}${edu.grade ? ` (${edu.grade})` : ""}`,
      category: "Education",
      sourceType: toSourceType(edu.source),
      sourceReference: edu.sourceFile || `${edu.source} entry`,
      confidence: edu.confidence ?? (edu.source === "manual" ? 1 : 0.8),
      confirmationStatus: toConfirmation(edu.status),
      verificationStatus: toVerification(edu.source),
    });
  }

  for (const bucket of ["programmingLanguages", "technical", "soft"] as const) {
    for (const s of resume.skills[bucket]) {
      records.push({
        id: createId("ev"),
        claim: getDisplayText(s),
        category:
          bucket === "programmingLanguages"
            ? "Programming Language"
            : bucket === "technical"
              ? "Technical Skill"
              : "Soft Skill",
        sourceType: toSourceType(s.source),
        sourceReference: s.sourceFile || `${s.source} entry`,
        confidence: s.confidence ?? (s.source === "manual" ? 1 : 0.8),
        confirmationStatus: toConfirmation(s.status),
        verificationStatus: toVerification(s.source),
      });
    }
  }

  for (const exp of [...resume.experience, ...resume.internships]) {
    records.push({
      id: createId("ev"),
      claim: `${exp.role} at ${exp.company}`,
      category: resume.internships.includes(exp) ? "Internship" : "Experience",
      sourceType: toSourceType(exp.source),
      sourceReference: exp.sourceFile || `${exp.source} entry`,
      confidence: exp.confidence ?? (exp.source === "manual" ? 1 : 0.8),
      confirmationStatus: toConfirmation(exp.status),
      verificationStatus: toVerification(exp.source),
    });
  }

  for (const proj of resume.projects) {
    records.push({
      id: createId("ev"),
      claim: proj.name,
      category: "Project",
      sourceType: toSourceType(proj.source),
      sourceReference: proj.sourceFile || proj.repoUrl || `${proj.source} entry`,
      confidence: proj.confidence ?? (proj.source === "manual" ? 1 : 0.8),
      confirmationStatus: toConfirmation(proj.status),
      verificationStatus: toVerification(proj.source),
    });
  }

  for (const cert of resume.certifications) {
    records.push({
      id: createId("ev"),
      claim: `${cert.name}${cert.issuer ? ` — ${cert.issuer}` : ""}`,
      category: "Certification",
      sourceType: toSourceType(cert.source),
      sourceReference: cert.sourceFile || cert.url || `${cert.source} entry`,
      confidence: cert.confidence ?? (cert.source === "manual" ? 1 : 0.8),
      confirmationStatus: toConfirmation(cert.status),
      verificationStatus: toVerification(cert.source),
    });
  }

  return records;
}

function parseYear(raw: string | undefined): number | null {
  if (!raw) return null;
  const m = raw.match(/\b(19|20)\d{2}\b/);
  return m ? Number(m[0]) : null;
}

/**
 * Flags unsupported or contradictory resume claims deterministically.
 */
export function detectEvidenceWarnings(resume: Resume): EvidenceWarning[] {
  const warnings: EvidenceWarning[] = [];

  for (const edu of resume.education) {
    const start = parseYear(edu.startDate);
    const end = parseYear(edu.endDate);
    if (start && end && end < start) {
      warnings.push({
        severity: "high",
        code: "DATE_CONFLICT",
        message: `Education "${edu.course}" ends (${edu.endDate}) before it starts (${edu.startDate}).`,
        relatedClaim: edu.course,
      });
    }
  }

  for (const exp of [...resume.experience, ...resume.internships]) {
    const start = parseYear(exp.startDate);
    const end = exp.current ? null : parseYear(exp.endDate);
    if (start && end && end < start) {
      warnings.push({
        severity: "high",
        code: "DATE_CONFLICT",
        message: `Role "${exp.role} at ${exp.company}" ends (${exp.endDate}) before it starts (${exp.startDate}).`,
        relatedClaim: `${exp.role} at ${exp.company}`,
      });
    }
    if (exp.bullets.some((b) => /\b\d{1,3}%\b/.test(getDisplayText(b))) && exp.source !== "upload") {
      warnings.push({
        severity: "low",
        code: "METRIC_UNVERIFIED",
        message: `Role "${exp.role}" includes percentage metric(s). Confirm these are exact user-measured figures before exporting.`,
        relatedClaim: exp.role,
      });
    }
  }

  // Detect duplicate skills across categories
  const seen = new Map<string, string>();
  for (const bucket of ["programmingLanguages", "technical", "soft"] as const) {
    for (const s of resume.skills[bucket]) {
      const val = getDisplayText(s).trim().toLowerCase();
      if (!val) continue;
      if (seen.has(val)) {
        warnings.push({
          severity: "low",
          code: "DUPLICATE_SKILL",
          message: `Skill "${getDisplayText(s)}" appears in both ${seen.get(val)} and ${bucket}.`,
          relatedClaim: getDisplayText(s),
        });
      } else {
        seen.set(val, bucket);
      }
    }
  }

  // Detect fresher claiming senior years
  const summary = getDisplayText(resume.basics.summary).toLowerCase();
  if (
    (resume.meta.experienceLevel === "student" || resume.meta.experienceLevel === "fresher") &&
    /\b([5-9]|\d{2,})\+?\s+years?\s+of\s+experience\b/.test(summary)
  ) {
    warnings.push({
      severity: "high",
      code: "LEVEL_CONTRADICTION",
      message:
        "Experience level is set to student/fresher, but the summary claims 5+ years of experience.",
      relatedClaim: "Summary",
    });
  }

  return warnings;
}
