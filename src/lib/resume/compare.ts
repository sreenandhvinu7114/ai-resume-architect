import { getDisplayText, type ResumeVersion } from "@/lib/schemas/resume";

export interface ResumeComparison {
  baseName: string;
  targetName: string;
  summaryChanged: boolean;
  skillsAdded: string[];
  skillsRemoved: string[];
  experienceDelta: number;
  projectsDelta: number;
  certificationsDelta: number;
  atsDelta: number | null;
  sectionOrderChanged: boolean;
}

function collectSkills(v: ResumeVersion): string[] {
  const r = v.resume;
  return [
    ...r.skills.programmingLanguages,
    ...r.skills.technical,
    ...r.skills.soft,
  ]
    .filter((s) => s.status === "approved")
    .map(getDisplayText)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function compareResumeVersions(
  base: ResumeVersion,
  target: ResumeVersion
): ResumeComparison {
  const baseSkills = collectSkills(base);
  const targetSkills = collectSkills(target);
  const baseLower = new Set(baseSkills.map((s) => s.toLowerCase()));
  const targetLower = new Set(targetSkills.map((s) => s.toLowerCase()));

  const skillsAdded = targetSkills.filter((s) => !baseLower.has(s.toLowerCase()));
  const skillsRemoved = baseSkills.filter((s) => !targetLower.has(s.toLowerCase()));

  const baseAts = base.latestAtsResult?.totalScore;
  const targetAts = target.latestAtsResult?.totalScore;

  return {
    baseName: base.name,
    targetName: target.name,
    summaryChanged:
      getDisplayText(base.resume.basics.summary).trim() !==
      getDisplayText(target.resume.basics.summary).trim(),
    skillsAdded,
    skillsRemoved,
    experienceDelta:
      target.resume.experience.length +
      target.resume.internships.length -
      (base.resume.experience.length + base.resume.internships.length),
    projectsDelta: target.resume.projects.length - base.resume.projects.length,
    certificationsDelta:
      target.resume.certifications.length - base.resume.certifications.length,
    atsDelta:
      typeof baseAts === "number" && typeof targetAts === "number"
        ? targetAts - baseAts
        : null,
    sectionOrderChanged:
      base.resume.meta.sectionOrder.join(",") !==
      target.resume.meta.sectionOrder.join(","),
  };
}
