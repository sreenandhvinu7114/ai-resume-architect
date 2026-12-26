import {
  getDisplayText,
  type DataSource,
  type ExtractedItem,
  type ExtractedItemType,
  type Resume,
} from "@/lib/schemas/resume";
import { createId, createTrackedText } from "./defaults";
import { looksLikeGovIdField, redactLikelyGovIds } from "@/lib/security/sanitize";

function strField(
  structured: Record<string, unknown> | undefined,
  key: string,
  fallback = ""
): string {
  const val = structured?.[key];
  return typeof val === "string" ? val.trim() : fallback;
}

function strArrayField(
  structured: Record<string, unknown> | undefined,
  key: string
): string[] {
  const val = structured?.[key];
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter(Boolean);
}

export function detectConflict(
  resume: Resume,
  type: ExtractedItemType,
  value: string
): string | undefined {
  const norm = value.trim().toLowerCase();
  if (!norm) return undefined;

  const basicsMap: Partial<Record<ExtractedItemType, keyof Resume["basics"]>> = {
    "basics.name": "name",
    "basics.email": "email",
    "basics.phone": "phone",
    "basics.location": "location",
    "basics.linkedin": "linkedin",
    "basics.github": "github",
    "basics.portfolio": "portfolio",
    "basics.headline": "headline",
    "basics.summary": "summary",
  };

  const basicKey = basicsMap[type];
  if (basicKey) {
    const existing = getDisplayText(resume.basics[basicKey]).trim();
    if (existing && existing.toLowerCase() !== norm) {
      return existing;
    }
  }

  return undefined;
}

export function applyExtractedItemToResume(
  resume: Resume,
  item: {
    type: ExtractedItemType;
    label: string;
    value: string;
    structured?: Record<string, unknown>;
    sourceFile?: string;
    confidence?: number;
  },
  source: DataSource
): Resume {
  // Defense-in-depth: never apply government ID numbers to the resume
  if (looksLikeGovIdField(item.label, item.value)) {
    return resume;
  }

  const safeValue = redactLikelyGovIds(item.value).text.trim();
  if (!safeValue) return resume;

  const s = item.structured;
  const meta = {
    source,
    sourceFile: item.sourceFile,
    confidence: item.confidence,
    status: "approved" as const,
  };

  switch (item.type) {
    case "basics.name":
    case "basics.email":
    case "basics.phone":
    case "basics.location":
    case "basics.linkedin":
    case "basics.github":
    case "basics.portfolio":
    case "basics.headline":
    case "basics.summary": {
      const key = item.type.replace("basics.", "") as keyof Resume["basics"];
      return {
        ...resume,
        basics: {
          ...resume.basics,
          [key]: createTrackedText(safeValue, source, "approved", {
            sourceFile: item.sourceFile,
            confidence: item.confidence,
          }),
        },
      };
    }

    case "skill.technical":
    case "skill.soft":
    case "skill.programmingLanguages": {
      const bucket = item.type.replace("skill.", "") as keyof Resume["skills"];
      const tokens = safeValue
        .split(/[,;\n]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      const existingLower = new Set(
        resume.skills[bucket].map((k) => getDisplayText(k).toLowerCase())
      );
      const additions = tokens
        .filter((t) => !existingLower.has(t.toLowerCase()))
        .map((t) =>
          createTrackedText(t, source, "approved", {
            sourceFile: item.sourceFile,
            confidence: item.confidence,
          })
        );
      if (additions.length === 0) return resume;
      return {
        ...resume,
        skills: {
          ...resume.skills,
          [bucket]: [...resume.skills[bucket], ...additions],
        },
      };
    }

    case "education": {
      const institution = strField(s, "institution") || safeValue;
      const course = strField(s, "course") || item.label || "Course / Degree";
      const detailsText = strField(s, "description");
      return {
        ...resume,
        education: [
          ...resume.education,
          {
            id: createId("edu"),
            institution,
            course,
            location: strField(s, "location") || undefined,
            startDate: strField(s, "startDate") || undefined,
            endDate: strField(s, "endDate") || strField(s, "date") || undefined,
            grade: strField(s, "grade") || undefined,
            details: detailsText
              ? createTrackedText(detailsText, source, "approved", {
                  sourceFile: item.sourceFile,
                  confidence: item.confidence,
                })
              : undefined,
            ...meta,
          },
        ],
      };
    }

    case "experience":
    case "internship": {
      const key = item.type === "experience" ? "experience" : "internships";
      const rawBullets = strArrayField(s, "bullets");
      const fallbackDesc = strField(s, "description") || safeValue;
      const bullets = (rawBullets.length > 0 ? rawBullets : [fallbackDesc])
        .map((b) => redactLikelyGovIds(b).text.trim())
        .filter(Boolean)
        .map((b) =>
          createTrackedText(b, source, "approved", {
            sourceFile: item.sourceFile,
            confidence: item.confidence,
          })
        );
      return {
        ...resume,
        [key]: [
          ...resume[key],
          {
            id: createId(item.type === "experience" ? "exp" : "int"),
            company: strField(s, "company") || strField(s, "organization") || "Organization",
            role: strField(s, "role") || strField(s, "title") || item.label || "Role",
            location: strField(s, "location") || undefined,
            startDate: strField(s, "startDate") || undefined,
            endDate: strField(s, "endDate") || undefined,
            current: strField(s, "endDate").toLowerCase() === "present",
            bullets,
            ...meta,
          },
        ],
      };
    }

    case "project": {
      const rawBullets = strArrayField(s, "bullets");
      const fallbackDesc = strField(s, "description") || safeValue;
      const bullets = (rawBullets.length > 0 ? rawBullets : [fallbackDesc])
        .map((b) => redactLikelyGovIds(b).text.trim())
        .filter(Boolean)
        .map((b) =>
          createTrackedText(b, source, "approved", {
            sourceFile: item.sourceFile,
            confidence: item.confidence,
          })
        );
      return {
        ...resume,
        projects: [
          ...resume.projects,
          {
            id: createId("proj"),
            name: strField(s, "name") || strField(s, "title") || item.label || "Project",
            role: strField(s, "role") || undefined,
            techStack: strArrayField(s, "techStack"),
            url: strField(s, "url") || undefined,
            repoUrl: strField(s, "repoUrl") || undefined,
            startDate: strField(s, "startDate") || undefined,
            endDate: strField(s, "endDate") || strField(s, "date") || undefined,
            bullets,
            ...meta,
          },
        ],
      };
    }

    case "certification": {
      return {
        ...resume,
        certifications: [
          ...resume.certifications,
          {
            id: createId("cert"),
            name: strField(s, "name") || strField(s, "title") || safeValue,
            issuer: strField(s, "issuer") || strField(s, "organization") || undefined,
            date: strField(s, "date") || strField(s, "endDate") || undefined,
            url: strField(s, "url") || undefined,
            ...meta,
          },
        ],
      };
    }

    case "achievement":
    case "workshop":
    case "publication":
    case "volunteering": {
      const keyMap = {
        achievement: "achievements",
        workshop: "workshops",
        publication: "publications",
        volunteering: "volunteering",
      } as const;
      const listKey = keyMap[item.type];
      const desc = strField(s, "description") || (strField(s, "title") ? safeValue : "");
      return {
        ...resume,
        [listKey]: [
          ...resume[listKey],
          {
            id: createId(item.type.slice(0, 4)),
            title: strField(s, "title") || strField(s, "name") || item.label || safeValue,
            organization:
              strField(s, "organization") || strField(s, "issuer") || undefined,
            date: strField(s, "date") || strField(s, "endDate") || undefined,
            url: strField(s, "url") || undefined,
            description: desc
              ? createTrackedText(desc, source, "approved", {
                  sourceFile: item.sourceFile,
                  confidence: item.confidence,
                })
              : undefined,
            ...meta,
          },
        ],
      };
    }

    case "language": {
      const name = strField(s, "name") || safeValue;
      const existing = resume.languages.some(
        (l) => l.name.toLowerCase() === name.toLowerCase()
      );
      if (existing) return resume;
      return {
        ...resume,
        languages: [
          ...resume.languages,
          {
            id: createId("lang"),
            name,
            proficiency: strField(s, "proficiency") || undefined,
            ...meta,
          },
        ],
      };
    }

    case "other": {
      return {
        ...resume,
        other: [
          ...resume.other,
          {
            id: createId("oth"),
            heading: item.label || "Additional Detail",
            details: createTrackedText(safeValue, source, "approved", {
              sourceFile: item.sourceFile,
              confidence: item.confidence,
            }),
            ...meta,
          },
        ],
      };
    }
  }
}

export function decorateExtractedItems(
  resume: Resume,
  rawItems: Array<{
    type: ExtractedItemType;
    label: string;
    value: string;
    confidence: number;
    structured?: Record<string, unknown>;
  }>,
  sourceFile: string
): ExtractedItem[] {
  return rawItems
    .filter((item) => !looksLikeGovIdField(item.label, item.value))
    .map((item) => {
      const safeValue = redactLikelyGovIds(item.value).text;
      return {
        id: createId("ext"),
        type: item.type,
        label: item.label,
        value: safeValue,
        structured: item.structured,
        sourceFile,
        confidence: Math.max(0, Math.min(1, item.confidence)),
        conflictWith: detectConflict(resume, item.type, safeValue),
        decision: "pending" as const,
      };
    });
}
