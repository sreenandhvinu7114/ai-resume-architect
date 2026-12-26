import { z } from "zod";
import { ResumeVersionSchema } from "./resume";

export const BACKUP_SCHEMA_VERSION = 1;

export const ResumeBackupSchema = z.object({
  app: z.literal("ai-resume-architect"),
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION),
  exportedAt: z.string(),
  activeVersionId: z.string(),
  versions: z.array(ResumeVersionSchema).min(1).max(50),
});

export type ResumeBackup = z.infer<typeof ResumeBackupSchema>;
