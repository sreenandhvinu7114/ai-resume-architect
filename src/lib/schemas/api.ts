import { z } from "zod";
import {
  ExperienceLevelSchema,
  ExtractedItemTypeSchema,
  ResumeSchema,
} from "./resume";

export const MAX_REQUEST_BYTES = 3_800_000; // Stay strictly under Vercel's 4.5 MB body limit
export const MAX_TEXT_LENGTH = 60_000;
export const MAX_JD_LENGTH = 20_000;

export const ChatMessageInputSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(8_000),
});

export const ChatRequestSchema = z.object({
  userMessage: z.string().min(1).max(8_000),
  history: z.array(ChatMessageInputSchema).max(16).default([]),
  resumeSummary: z.object({
    targetRole: z.string().max(200).default(""),
    experienceLevel: ExperienceLevelSchema.optional(),
    knownFields: z.array(z.string().max(120)).max(60).default([]),
    missingSections: z.array(z.string().max(80)).max(20).default([]),
    basics: z
      .object({
        name: z.string().max(200).optional(),
        email: z.string().max(200).optional(),
        phone: z.string().max(80).optional(),
        location: z.string().max(200).optional(),
        linkedin: z.string().max(300).optional(),
        github: z.string().max(300).optional(),
        portfolio: z.string().max(300).optional(),
        headline: z.string().max(300).optional(),
        summary: z.string().max(2000).optional(),
      })
      .default({}),
    counts: z.record(z.string(), z.number().int().min(0)).default({}),
  }),
  action: z
    .enum(["chat", "skip", "edit_earlier", "return_incomplete"])
    .default("chat"),
});
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const PatchOperationSchema = z.object({
  fieldType: ExtractedItemTypeSchema,
  label: z.string().max(200),
  originalValue: z.string().max(4_000),
  improvedValue: z.string().max(4_000).optional(),
  reason: z.string().max(500).optional(),
  structured: z
    .object({
      institution: z.string().max(300).optional(),
      course: z.string().max(300).optional(),
      company: z.string().max(300).optional(),
      role: z.string().max(300).optional(),
      name: z.string().max(300).optional(),
      title: z.string().max(300).optional(),
      organization: z.string().max(300).optional(),
      issuer: z.string().max(300).optional(),
      location: z.string().max(200).optional(),
      startDate: z.string().max(80).optional(),
      endDate: z.string().max(80).optional(),
      date: z.string().max(80).optional(),
      grade: z.string().max(80).optional(),
      proficiency: z.string().max(80).optional(),
      url: z.string().max(500).optional(),
      repoUrl: z.string().max(500).optional(),
      techStack: z.array(z.string().max(80)).max(30).optional(),
      bullets: z.array(z.string().max(1_000)).max(12).optional(),
      description: z.string().max(2_000).optional(),
    })
    .optional(),
});

export const ChatAIResponseSchema = z.object({
  reply: z.string().min(1).max(3_000),
  targetRole: z.string().max(200).optional(),
  experienceLevel: ExperienceLevelSchema.optional(),
  extractedFacts: z.array(PatchOperationSchema).max(30).default([]),
  suggestedRewrites: z
    .array(
      z.object({
        label: z.string().max(200),
        targetPath: z.string().max(200),
        originalText: z.string().max(4_000),
        improvedText: z.string().max(4_000),
        reason: z.string().max(500).optional(),
      })
    )
    .max(10)
    .default([]),
  suggestedSkills: z.array(z.string().max(80)).max(12).default([]),
  warnings: z.array(z.string().max(400)).max(8).default([]),
  followUps: z.array(z.string().max(300)).max(5).default([]),
});
export type ChatAIResponse = z.infer<typeof ChatAIResponseSchema>;

export const ExtractRequestSchema = z.object({
  fileName: z.string().min(1).max(255),
  mode: z.enum(["text", "ocr"]),
  text: z.string().max(MAX_TEXT_LENGTH).optional(),
  imageBase64: z.string().max(3_500_000).optional(),
  mimeType: z
    .enum(["image/jpeg", "image/png", "image/webp"])
    .optional(),
  existingBasics: z
    .object({
      name: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      location: z.string().optional(),
    })
    .optional(),
});
export type ExtractRequest = z.infer<typeof ExtractRequestSchema>;

export const ExtractAIResponseSchema = z.object({
  items: z
    .array(
      z.object({
        type: ExtractedItemTypeSchema,
        label: z.string().max(200),
        value: z.string().max(4_000),
        confidence: z.number().min(0).max(1),
        structured: z
          .object({
            institution: z.string().max(300).optional(),
            course: z.string().max(300).optional(),
            company: z.string().max(300).optional(),
            role: z.string().max(300).optional(),
            name: z.string().max(300).optional(),
            title: z.string().max(300).optional(),
            organization: z.string().max(300).optional(),
            issuer: z.string().max(300).optional(),
            location: z.string().max(200).optional(),
            startDate: z.string().max(80).optional(),
            endDate: z.string().max(80).optional(),
            date: z.string().max(80).optional(),
            grade: z.string().max(80).optional(),
            proficiency: z.string().max(80).optional(),
            url: z.string().max(500).optional(),
            repoUrl: z.string().max(500).optional(),
            techStack: z.array(z.string().max(80)).max(30).optional(),
            bullets: z.array(z.string().max(1_000)).max(12).optional(),
            description: z.string().max(2_000).optional(),
          })
          .optional(),
      })
    )
    .max(60)
    .default([]),
  warnings: z.array(z.string().max(400)).max(10).default([]),
});
export type ExtractAIResponse = z.infer<typeof ExtractAIResponseSchema>;

export const AtsInsightsRequestSchema = z.object({
  resumeText: z.string().min(10).max(MAX_TEXT_LENGTH),
  jobDescription: z.string().max(MAX_JD_LENGTH).default(""),
  targetRole: z.string().max(200).default(""),
  missingKeywords: z.array(z.string().max(80)).max(40).default([]),
});
export type AtsInsightsRequest = z.infer<typeof AtsInsightsRequestSchema>;

export const AtsInsightsAIResponseSchema = z.object({
  summary: z.string().max(1_500),
  semanticMatches: z.array(z.string().max(120)).max(25).default([]),
  priorityFixes: z.array(z.string().max(300)).max(10).default([]),
  skillGapAdvice: z.array(z.string().max(300)).max(10).default([]),
});
export type AtsInsightsAIResponse = z.infer<typeof AtsInsightsAIResponseSchema>;

export const TailorRequestSchema = z.object({
  resume: ResumeSchema,
  jobDescription: z.string().min(20).max(MAX_JD_LENGTH),
  targetRole: z.string().max(200).default(""),
});
export type TailorRequest = z.infer<typeof TailorRequestSchema>;

export const TailorAIResponseSchema = z.object({
  rationale: z.string().max(1_500),
  suggestedSectionOrder: z.array(z.string().max(40)).max(15).default([]),
  rewrittenSummary: z.string().max(1_500).optional(),
  rephrasedBullets: z
    .array(
      z.object({
        section: z.enum(["experience", "internships", "projects"]),
        entryId: z.string(),
        bulletId: z.string(),
        originalText: z.string(),
        improvedText: z.string(),
        reason: z.string().max(400),
      })
    )
    .max(25)
    .default([]),
  missingSkillGaps: z.array(z.string().max(120)).max(20).default([]),
});
export type TailorAIResponse = z.infer<typeof TailorAIResponseSchema>;

export const CareerActionSchema = z.enum([
  "improve_resume",
  "headlines",
  "objectives",
  "linkedin",
  "recruiter_expectations",
  "skill_gaps",
  "academic_projects",
]);
export type CareerAction = z.infer<typeof CareerActionSchema>;

export const CareerRequestSchema = z.object({
  action: CareerActionSchema,
  resumeText: z.string().min(10).max(MAX_TEXT_LENGTH),
  targetRole: z.string().max(200).default(""),
  experienceLevel: ExperienceLevelSchema.optional(),
  jobDescription: z.string().max(MAX_JD_LENGTH).optional(),
});
export type CareerRequest = z.infer<typeof CareerRequestSchema>;

export const CareerAIResponseSchema = z.object({
  title: z.string().max(200),
  overview: z.string().max(2_000),
  suggestions: z
    .array(
      z.object({
        label: z.string().max(200),
        originalText: z.string().max(2_000).optional(),
        suggestedText: z.string().max(3_000),
        note: z.string().max(500).optional(),
      })
    )
    .max(15)
    .default([]),
  questions: z.array(z.string().max(300)).max(8).default([]),
  warnings: z.array(z.string().max(400)).max(8).default([]),
});
export type CareerAIResponse = z.infer<typeof CareerAIResponseSchema>;
