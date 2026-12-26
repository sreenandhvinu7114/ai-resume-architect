import { z } from "zod";

export const DataSourceSchema = z.enum(["chat", "upload", "manual"]);
export type DataSource = z.infer<typeof DataSourceSchema>;

export const EntryStatusSchema = z.enum(["pending", "approved", "rejected"]);
export type EntryStatus = z.infer<typeof EntryStatusSchema>;

export const ExperienceLevelSchema = z.enum(["student", "fresher", "experienced"]);
export type ExperienceLevel = z.infer<typeof ExperienceLevelSchema>;

export const TemplateIdSchema = z.enum([
  "modern-professional",
  "minimalist",
  "corporate",
  "software-engineer",
  "ai-data-science",
  "fresher",
  "student",
  "internship",
  "academic",
  "creative",
]);
export type TemplateId = z.infer<typeof TemplateIdSchema>;

export const SectionKeySchema = z.enum([
  "summary",
  "education",
  "skills",
  "experience",
  "internships",
  "projects",
  "certifications",
  "achievements",
  "workshops",
  "publications",
  "volunteering",
  "languages",
  "other",
]);
export type SectionKey = z.infer<typeof SectionKeySchema>;

export const DEFAULT_SECTION_ORDER: SectionKey[] = [
  "summary",
  "education",
  "skills",
  "experience",
  "internships",
  "projects",
  "certifications",
  "achievements",
  "workshops",
  "publications",
  "volunteering",
  "languages",
  "other",
];

/**
 * Every fact records its original wording, optional AI-improved wording,
 * provenance (chat | upload | manual), and approval status.
 */
export const TrackedTextSchema = z.object({
  id: z.string(),
  originalText: z.string(),
  improvedText: z.string().optional(),
  activeText: z.enum(["original", "improved"]).default("original"),
  source: DataSourceSchema,
  sourceFile: z.string().optional(),
  status: EntryStatusSchema,
  confidence: z.number().min(0).max(1).optional(),
  updatedAt: z.string().optional(),
});
export type TrackedText = z.infer<typeof TrackedTextSchema>;

export const EducationEntrySchema = z.object({
  id: z.string(),
  institution: z.string(),
  course: z.string(),
  location: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  grade: z.string().optional(),
  details: TrackedTextSchema.optional(),
  source: DataSourceSchema,
  sourceFile: z.string().optional(),
  status: EntryStatusSchema,
  confidence: z.number().min(0).max(1).optional(),
});
export type EducationEntry = z.infer<typeof EducationEntrySchema>;

export const ExperienceEntrySchema = z.object({
  id: z.string(),
  company: z.string(),
  role: z.string(),
  location: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  current: z.boolean().optional(),
  bullets: z.array(TrackedTextSchema),
  source: DataSourceSchema,
  sourceFile: z.string().optional(),
  status: EntryStatusSchema,
  confidence: z.number().min(0).max(1).optional(),
});
export type ExperienceEntry = z.infer<typeof ExperienceEntrySchema>;

export const ProjectEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string().optional(),
  techStack: z.array(z.string()),
  url: z.string().optional(),
  repoUrl: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  bullets: z.array(TrackedTextSchema),
  source: DataSourceSchema,
  sourceFile: z.string().optional(),
  status: EntryStatusSchema,
  confidence: z.number().min(0).max(1).optional(),
});
export type ProjectEntry = z.infer<typeof ProjectEntrySchema>;

export const CertificationEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  issuer: z.string().optional(),
  date: z.string().optional(),
  url: z.string().optional(),
  source: DataSourceSchema,
  sourceFile: z.string().optional(),
  status: EntryStatusSchema,
  confidence: z.number().min(0).max(1).optional(),
});
export type CertificationEntry = z.infer<typeof CertificationEntrySchema>;

export const SimpleDatedEntrySchema = z.object({
  id: z.string(),
  title: z.string(),
  organization: z.string().optional(),
  date: z.string().optional(),
  url: z.string().optional(),
  description: TrackedTextSchema.optional(),
  source: DataSourceSchema,
  sourceFile: z.string().optional(),
  status: EntryStatusSchema,
  confidence: z.number().min(0).max(1).optional(),
});
export type SimpleDatedEntry = z.infer<typeof SimpleDatedEntrySchema>;

export const LanguageEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  proficiency: z.string().optional(),
  source: DataSourceSchema,
  sourceFile: z.string().optional(),
  status: EntryStatusSchema,
  confidence: z.number().min(0).max(1).optional(),
});
export type LanguageEntry = z.infer<typeof LanguageEntrySchema>;

export const OtherEntrySchema = z.object({
  id: z.string(),
  heading: z.string(),
  details: TrackedTextSchema,
  source: DataSourceSchema,
  sourceFile: z.string().optional(),
  status: EntryStatusSchema,
  confidence: z.number().min(0).max(1).optional(),
});
export type OtherEntry = z.infer<typeof OtherEntrySchema>;

export const SkillItemSchema = TrackedTextSchema;
export type SkillItem = z.infer<typeof SkillItemSchema>;

export const ResumeMetaSchema = z.object({
  targetRole: z.string().default(""),
  experienceLevel: ExperienceLevelSchema.optional(),
  pageTarget: z.union([z.literal(1), z.literal(2)]).default(1),
  templateId: TemplateIdSchema.default("modern-professional"),
  sectionOrder: z.array(SectionKeySchema).default(DEFAULT_SECTION_ORDER),
  accentColorOverride: z.string().optional(),
});
export type ResumeMeta = z.infer<typeof ResumeMetaSchema>;

export const ResumeBasicsSchema = z.object({
  name: TrackedTextSchema.optional(),
  email: TrackedTextSchema.optional(),
  phone: TrackedTextSchema.optional(),
  location: TrackedTextSchema.optional(),
  linkedin: TrackedTextSchema.optional(),
  github: TrackedTextSchema.optional(),
  portfolio: TrackedTextSchema.optional(),
  headline: TrackedTextSchema.optional(),
  summary: TrackedTextSchema.optional(),
});
export type ResumeBasics = z.infer<typeof ResumeBasicsSchema>;

export const ResumeSkillsSchema = z.object({
  technical: z.array(SkillItemSchema),
  soft: z.array(SkillItemSchema),
  programmingLanguages: z.array(SkillItemSchema),
});
export type ResumeSkills = z.infer<typeof ResumeSkillsSchema>;

export const ResumeSchema = z.object({
  meta: ResumeMetaSchema,
  basics: ResumeBasicsSchema,
  education: z.array(EducationEntrySchema),
  skills: ResumeSkillsSchema,
  experience: z.array(ExperienceEntrySchema),
  internships: z.array(ExperienceEntrySchema),
  projects: z.array(ProjectEntrySchema),
  certifications: z.array(CertificationEntrySchema),
  achievements: z.array(SimpleDatedEntrySchema),
  workshops: z.array(SimpleDatedEntrySchema),
  publications: z.array(SimpleDatedEntrySchema),
  volunteering: z.array(SimpleDatedEntrySchema),
  languages: z.array(LanguageEntrySchema),
  other: z.array(OtherEntrySchema),
});
export type Resume = z.infer<typeof ResumeSchema>;

export const AtsAreaScoreSchema = z.object({
  key: z.enum([
    "keywordMatch",
    "completeness",
    "formatSafety",
    "writingQuality",
    "lengthReadability",
  ]),
  score: z.number(),
  maxScore: z.number(),
  rawMax: z.number(),
  notes: z.array(z.string()),
});
export type AtsAreaScore = z.infer<typeof AtsAreaScoreSchema>;

export const AtsIssueSchema = z.object({
  severity: z.enum(["high", "medium", "low"]),
  area: z.string(),
  message: z.string(),
  fix: z.string(),
});
export type AtsIssue = z.infer<typeof AtsIssueSchema>;

export const AtsResultSchema = z.object({
  totalScore: z.number().min(0).max(100),
  hasJobDescription: z.boolean(),
  areas: z.array(AtsAreaScoreSchema),
  matchedKeywords: z.array(z.string()),
  missingKeywords: z.array(z.string()),
  issues: z.array(AtsIssueSchema),
  calculatedAt: z.string(),
  disclaimer: z.string(),
});
export type AtsResult = z.infer<typeof AtsResultSchema>;

export const ChatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant", "system"]),
  content: z.string(),
  createdAt: z.string(),
  relatedSection: z.string().optional(),
  suggestedSkills: z.array(z.string()).optional(),
  followUps: z.array(z.string()).optional(),
  warnings: z.array(z.string()).optional(),
  error: z.boolean().optional(),
  sourceUserMessageId: z.string().optional(),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const ExtractedItemTypeSchema = z.enum([
  "basics.name",
  "basics.email",
  "basics.phone",
  "basics.location",
  "basics.linkedin",
  "basics.github",
  "basics.portfolio",
  "basics.headline",
  "basics.summary",
  "education",
  "skill.technical",
  "skill.soft",
  "skill.programmingLanguages",
  "experience",
  "internship",
  "project",
  "certification",
  "achievement",
  "workshop",
  "publication",
  "volunteering",
  "language",
  "other",
]);
export type ExtractedItemType = z.infer<typeof ExtractedItemTypeSchema>;

export const ExtractedItemSchema = z.object({
  id: z.string(),
  type: ExtractedItemTypeSchema,
  label: z.string(),
  value: z.string(),
  structured: z.record(z.string(), z.unknown()).optional(),
  sourceFile: z.string(),
  confidence: z.number().min(0).max(1),
  conflictWith: z.string().optional(),
  decision: z.enum(["pending", "accepted", "rejected"]).default("pending"),
});
export type ExtractedItem = z.infer<typeof ExtractedItemSchema>;

export const PendingRewriteSchema = z.object({
  id: z.string(),
  targetPath: z.string(),
  entryId: z.string().optional(),
  bulletId: z.string().optional(),
  label: z.string(),
  originalText: z.string(),
  improvedText: z.string(),
  reason: z.string().optional(),
  source: DataSourceSchema,
  status: EntryStatusSchema.default("pending"),
});
export type PendingRewrite = z.infer<typeof PendingRewriteSchema>;

export const ResumeVersionSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  resume: ResumeSchema,
  messages: z.array(ChatMessageSchema),
  latestAtsResult: AtsResultSchema.optional(),
  jobDescription: z.string().default(""),
});
export type ResumeVersion = z.infer<typeof ResumeVersionSchema>;

export function getDisplayText(tracked: TrackedText | undefined): string {
  if (!tracked || tracked.status === "rejected") return "";
  if (tracked.activeText === "improved" && tracked.improvedText) {
    return tracked.improvedText;
  }
  return tracked.originalText;
}

export function isApproved(status: EntryStatus): boolean {
  return status === "approved";
}
