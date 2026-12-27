import { z } from "zod";

export const EvidenceSourceTypeSchema = z.enum([
  "upload",
  "user_description",
  "github",
  "manual",
]);
export type EvidenceSourceType = z.infer<typeof EvidenceSourceTypeSchema>;

export const EvidenceConfirmationStatusSchema = z.enum([
  "awaiting_confirmation",
  "confirmed",
  "edited",
  "rejected",
]);
export type EvidenceConfirmationStatus = z.infer<typeof EvidenceConfirmationStatusSchema>;

/**
 * Intentionally contains NO "independently_verified" value.
 * Document extraction and user declarations are NEVER independent third-party verification.
 */
export const EvidenceVerificationStatusSchema = z.enum([
  "extracted_from_source_unverified",
  "user_declared_unverified",
]);
export type EvidenceVerificationStatus = z.infer<typeof EvidenceVerificationStatusSchema>;

export const EvidenceRecordSchema = z.object({
  id: z.string(),
  claim: z.string(),
  category: z.string(),
  sourceType: EvidenceSourceTypeSchema,
  sourceReference: z.string(),
  confidence: z.number().min(0).max(1),
  confirmationStatus: EvidenceConfirmationStatusSchema,
  verificationStatus: EvidenceVerificationStatusSchema,
});
export type EvidenceRecord = z.infer<typeof EvidenceRecordSchema>;

export interface EvidenceWarning {
  severity: "high" | "medium" | "low";
  code: string;
  message: string;
  relatedClaim?: string;
}
