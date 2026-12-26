import {
  DEFAULT_SECTION_ORDER,
  getDisplayText,
  type ChatMessage,
  type DataSource,
  type EntryStatus,
  type Resume,
  type ResumeVersion,
  type TrackedText,
} from "@/lib/schemas/resume";
import { en } from "@/i18n/en";

export function createId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createTrackedText(
  text: string,
  source: DataSource = "manual",
  status: EntryStatus = "approved",
  extras?: Partial<TrackedText>
): TrackedText {
  return {
    id: createId("txt"),
    originalText: text,
    activeText: "original",
    source,
    status,
    updatedAt: new Date().toISOString(),
    ...extras,
  };
}

export function createEmptyResume(): Resume {
  return {
    meta: {
      targetRole: "",
      experienceLevel: undefined,
      pageTarget: 1,
      templateId: "modern-professional",
      sectionOrder: [...DEFAULT_SECTION_ORDER],
    },
    basics: {},
    education: [],
    skills: {
      technical: [],
      soft: [],
      programmingLanguages: [],
    },
    experience: [],
    internships: [],
    projects: [],
    certifications: [],
    achievements: [],
    workshops: [],
    publications: [],
    volunteering: [],
    languages: [],
    other: [],
  };
}

export function createWelcomeMessage(): ChatMessage {
  return {
    id: createId("msg"),
    role: "assistant",
    content: en.workspace.welcomeMessage,
    createdAt: new Date().toISOString(),
    relatedSection: "meta",
  };
}

export function createEmptyVersion(name = "Resume v1"): ResumeVersion {
  const now = new Date().toISOString();
  return {
    id: createId("ver"),
    name,
    createdAt: now,
    updatedAt: now,
    resume: createEmptyResume(),
    messages: [createWelcomeMessage()],
    jobDescription: "",
  };
}

export function canExportResume(resume: Resume): boolean {
  const hasName = Boolean(getDisplayText(resume.basics.name).trim());
  const hasEmail = Boolean(getDisplayText(resume.basics.email).trim());
  const hasPhone = Boolean(getDisplayText(resume.basics.phone).trim());
  return hasName && (hasEmail || hasPhone);
}

export function calculateCompletion(resume: Resume): number {
  const checks: boolean[] = [
    Boolean(resume.meta.targetRole.trim()),
    Boolean(getDisplayText(resume.basics.name).trim()),
    Boolean(getDisplayText(resume.basics.email).trim()),
    Boolean(getDisplayText(resume.basics.phone).trim()),
    Boolean(getDisplayText(resume.basics.location).trim()),
    Boolean(getDisplayText(resume.basics.summary).trim()),
    resume.education.some((e) => e.status === "approved"),
    resume.skills.technical.some((s) => s.status === "approved") ||
      resume.skills.programmingLanguages.some((s) => s.status === "approved"),
    resume.experience.some((e) => e.status === "approved") ||
      resume.internships.some((e) => e.status === "approved") ||
      resume.projects.some((p) => p.status === "approved"),
    resume.certifications.some((c) => c.status === "approved") ||
      resume.achievements.some((a) => a.status === "approved") ||
      resume.workshops.some((w) => w.status === "approved") ||
      resume.volunteering.some((v) => v.status === "approved") ||
      resume.languages.some((l) => l.status === "approved"),
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

export function resumeHasAnyData(resume: Resume): boolean {
  const b = resume.basics;
  if (
    resume.meta.targetRole.trim() ||
    getDisplayText(b.name) ||
    getDisplayText(b.email) ||
    getDisplayText(b.phone) ||
    getDisplayText(b.summary)
  ) {
    return true;
  }
  return (
    resume.education.length > 0 ||
    resume.skills.technical.length > 0 ||
    resume.skills.soft.length > 0 ||
    resume.skills.programmingLanguages.length > 0 ||
    resume.experience.length > 0 ||
    resume.internships.length > 0 ||
    resume.projects.length > 0 ||
    resume.certifications.length > 0 ||
    resume.achievements.length > 0 ||
    resume.workshops.length > 0 ||
    resume.publications.length > 0 ||
    resume.volunteering.length > 0 ||
    resume.languages.length > 0 ||
    resume.other.length > 0
  );
}

export function getKnownFieldsSummary(resume: Resume): {
  knownFields: string[];
  missingSections: string[];
  counts: Record<string, number>;
} {
  const knownFields: string[] = [];
  const missingSections: string[] = [];

  if (resume.meta.targetRole) knownFields.push("targetRole");
  if (resume.meta.experienceLevel) knownFields.push("experienceLevel");

  const basicKeys: Array<keyof Resume["basics"]> = [
    "name",
    "email",
    "phone",
    "location",
    "linkedin",
    "github",
    "portfolio",
    "headline",
    "summary",
  ];
  for (const key of basicKeys) {
    if (getDisplayText(resume.basics[key]).trim()) {
      knownFields.push(`basics.${key}`);
    } else if (["name", "email", "phone", "summary"].includes(key)) {
      missingSections.push(`basics.${key}`);
    }
  }

  const counts = {
    education: resume.education.filter((e) => e.status === "approved").length,
    technicalSkills: resume.skills.technical.filter((s) => s.status === "approved").length,
    softSkills: resume.skills.soft.filter((s) => s.status === "approved").length,
    programmingLanguages: resume.skills.programmingLanguages.filter((s) => s.status === "approved").length,
    experience: resume.experience.filter((e) => e.status === "approved").length,
    internships: resume.internships.filter((e) => e.status === "approved").length,
    projects: resume.projects.filter((p) => p.status === "approved").length,
    certifications: resume.certifications.filter((c) => c.status === "approved").length,
    achievements: resume.achievements.filter((a) => a.status === "approved").length,
    workshops: resume.workshops.filter((w) => w.status === "approved").length,
    publications: resume.publications.filter((p) => p.status === "approved").length,
    volunteering: resume.volunteering.filter((v) => v.status === "approved").length,
    languages: resume.languages.filter((l) => l.status === "approved").length,
  };

  if (counts.education === 0) missingSections.push("education");
  if (counts.technicalSkills + counts.programmingLanguages === 0) missingSections.push("skills");
  if (counts.experience === 0 && resume.meta.experienceLevel === "experienced") {
    missingSections.push("experience");
  }
  if (counts.projects === 0) missingSections.push("projects");
  if (counts.certifications === 0) missingSections.push("certifications");

  return { knownFields, missingSections, counts };
}

export function resumeToPlainText(resume: Resume): string {
  const lines: string[] = [];
  const push = (label: string, value: string | undefined) => {
    const clean = value?.trim();
    if (clean) lines.push(`${label}: ${clean}`);
  };

  const b = resume.basics;
  push("Name", getDisplayText(b.name));
  push("Target Role", resume.meta.targetRole);
  push("Headline", getDisplayText(b.headline));
  push("Email", getDisplayText(b.email));
  push("Phone", getDisplayText(b.phone));
  push("Location", getDisplayText(b.location));
  push("LinkedIn", getDisplayText(b.linkedin));
  push("GitHub", getDisplayText(b.github));
  push("Portfolio", getDisplayText(b.portfolio));

  const summary = getDisplayText(b.summary);
  if (summary) {
    lines.push("\nSUMMARY\n" + summary);
  }

  const approvedEdu = resume.education.filter((e) => e.status === "approved");
  if (approvedEdu.length) {
    lines.push("\nEDUCATION");
    for (const e of approvedEdu) {
      lines.push(
        `${e.course} — ${e.institution}${e.startDate || e.endDate ? ` (${e.startDate ?? ""} - ${e.endDate ?? ""})` : ""}${e.grade ? ` | ${e.grade}` : ""}`
      );
    }
  }

  const tech = resume.skills.technical.filter((s) => s.status === "approved").map(getDisplayText).filter(Boolean);
  const prog = resume.skills.programmingLanguages.filter((s) => s.status === "approved").map(getDisplayText).filter(Boolean);
  const soft = resume.skills.soft.filter((s) => s.status === "approved").map(getDisplayText).filter(Boolean);
  if (tech.length || prog.length || soft.length) {
    lines.push("\nSKILLS");
    if (prog.length) lines.push("Programming Languages: " + prog.join(", "));
    if (tech.length) lines.push("Technical Skills: " + tech.join(", "));
    if (soft.length) lines.push("Soft Skills: " + soft.join(", "));
  }

  const appendExp = (title: string, list: Resume["experience"]) => {
    const items = list.filter((e) => e.status === "approved");
    if (!items.length) return;
    lines.push(`\n${title}`);
    for (const e of items) {
      lines.push(
        `${e.role} — ${e.company}${e.startDate || e.endDate || e.current ? ` (${e.startDate ?? ""} - ${e.current ? "Present" : e.endDate ?? ""})` : ""}`
      );
      for (const bl of e.bullets) {
        const txt = getDisplayText(bl);
        if (txt) lines.push(`- ${txt}`);
      }
    }
  };
  appendExp("EXPERIENCE", resume.experience);
  appendExp("INTERNSHIPS", resume.internships);

  const projects = resume.projects.filter((p) => p.status === "approved");
  if (projects.length) {
    lines.push("\nPROJECTS");
    for (const p of projects) {
      lines.push(`${p.name}${p.techStack.length ? ` [${p.techStack.join(", ")}]` : ""}`);
      for (const bl of p.bullets) {
        const txt = getDisplayText(bl);
        if (txt) lines.push(`- ${txt}`);
      }
    }
  }

  const certs = resume.certifications.filter((c) => c.status === "approved");
  if (certs.length) {
    lines.push("\nCERTIFICATIONS");
    for (const c of certs) {
      lines.push(`${c.name}${c.issuer ? ` — ${c.issuer}` : ""}${c.date ? ` (${c.date})` : ""}`);
    }
  }

  const appendSimple = (title: string, list: Resume["achievements"]) => {
    const items = list.filter((i) => i.status === "approved");
    if (!items.length) return;
    lines.push(`\n${title}`);
    for (const i of items) {
      const desc = getDisplayText(i.description);
      lines.push(`${i.title}${i.organization ? ` — ${i.organization}` : ""}${i.date ? ` (${i.date})` : ""}${desc ? `: ${desc}` : ""}`);
    }
  };
  appendSimple("ACHIEVEMENTS", resume.achievements);
  appendSimple("WORKSHOPS & HACKATHONS", resume.workshops);
  appendSimple("PUBLICATIONS", resume.publications);
  appendSimple("VOLUNTEERING", resume.volunteering);

  const langs = resume.languages.filter((l) => l.status === "approved");
  if (langs.length) {
    lines.push("\nLANGUAGES");
    lines.push(langs.map((l) => (l.proficiency ? `${l.name} (${l.proficiency})` : l.name)).join(", "));
  }

  const other = resume.other.filter((o) => o.status === "approved");
  if (other.length) {
    lines.push("\nOTHER");
    for (const o of other) {
      lines.push(`${o.heading}: ${getDisplayText(o.details)}`);
    }
  }

  return lines.join("\n").trim();
}
