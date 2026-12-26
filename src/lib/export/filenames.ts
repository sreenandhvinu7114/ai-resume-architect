import { getDisplayText, type Resume } from "@/lib/schemas/resume";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function buildExportFileName(
  resume: Resume,
  versionName: string,
  ext: "pdf" | "docx" | "json"
): string {
  const person = slugify(getDisplayText(resume.basics.name)) || "resume";
  const ver = slugify(versionName) || "v1";
  return `${person}-${ver}.${ext}`;
}
