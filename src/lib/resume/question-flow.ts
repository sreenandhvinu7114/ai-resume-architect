import { getDisplayText, type Resume } from "@/lib/schemas/resume";

export interface NextQuestion {
  section: string;
  question: string;
}

/**
 * Deterministic next-question planner used for "Skip" / "Incomplete sections"
 * and as a helpful fallback when AI is unavailable.
 */
export function getIncompleteSections(resume: Resume): NextQuestion[] {
  const missing: NextQuestion[] = [];
  const level = resume.meta.experienceLevel;

  if (!resume.meta.targetRole.trim() || !level) {
    missing.push({
      section: "meta",
      question:
        "What target role are you applying for, and are you a student, fresher, or experienced professional?",
    });
  }
  if (!getDisplayText(resume.basics.name).trim()) {
    missing.push({
      section: "basics.name",
      question: "What is your full name as you want it on your resume?",
    });
  }
  if (!getDisplayText(resume.basics.email).trim() && !getDisplayText(resume.basics.phone).trim()) {
    missing.push({
      section: "basics.email",
      question: "What email address or phone number should recruiters use to contact you?",
    });
  } else if (!getDisplayText(resume.basics.email).trim()) {
    missing.push({
      section: "basics.email",
      question: "What email address would you like to include?",
    });
  } else if (!getDisplayText(resume.basics.phone).trim()) {
    missing.push({
      section: "basics.phone",
      question: "Would you like to add a phone number? (Optional — you can skip.)",
    });
  }
  if (!getDisplayText(resume.basics.location).trim()) {
    missing.push({
      section: "basics.location",
      question: "Which city and country are you based in?",
    });
  }
  if (resume.education.filter((e) => e.status === "approved").length === 0) {
    missing.push({
      section: "education",
      question:
        "What is your most recent degree or course, institution name, dates, and CGPA or percentage (if you'd like to include it)?",
    });
  }
  if (
    resume.skills.technical.filter((s) => s.status === "approved").length === 0 &&
    resume.skills.programmingLanguages.filter((s) => s.status === "approved").length === 0
  ) {
    missing.push({
      section: "skills",
      question:
        "Which technical skills, tools, or programming languages do you genuinely use? You can type them or upload a document.",
    });
  }
  if (level === "experienced" && resume.experience.filter((e) => e.status === "approved").length === 0) {
    missing.push({
      section: "experience",
      question:
        "Tell me about your most recent job: company, role title, dates, and 2–3 real accomplishments or responsibilities.",
    });
  }
  if (
    (level === "student" || level === "fresher") &&
    resume.internships.filter((i) => i.status === "approved").length === 0
  ) {
    missing.push({
      section: "internships",
      question: "Have you completed any internships? Share company, role, dates, and what you worked on (or skip).",
    });
  }
  if (resume.projects.filter((p) => p.status === "approved").length === 0) {
    missing.push({
      section: "projects",
      question:
        "What is a project you're proud of? Include its name, tech stack, and what you actually built or achieved.",
    });
  }
  if (!getDisplayText(resume.basics.summary).trim()) {
    missing.push({
      section: "basics.summary",
      question:
        "Would you like to add a brief summary or objective? Share 1–2 sentences about your focus and goals.",
    });
  }
  if (resume.certifications.filter((c) => c.status === "approved").length === 0) {
    missing.push({
      section: "certifications",
      question: "Do you have any relevant certifications, workshops, or hackathons to add?",
    });
  }
  return missing;
}
