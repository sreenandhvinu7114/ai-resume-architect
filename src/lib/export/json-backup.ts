import { BACKUP_SCHEMA_VERSION, ResumeBackupSchema, type ResumeBackup } from "@/lib/schemas/backup";
import type { ResumeVersion } from "@/lib/schemas/resume";

export function createBackupPayload(
  versions: ResumeVersion[],
  activeVersionId: string
): ResumeBackup {
  return {
    app: "ai-resume-architect",
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    activeVersionId,
    versions,
  };
}

export function downloadJsonBackup(
  versions: ResumeVersion[],
  activeVersionId: string,
  fileName = "ai-resume-architect-backup.json"
): void {
  const payload = createBackupPayload(versions, activeVersionId);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseAndValidateBackup(rawJson: string): {
  ok: true;
  data: ResumeBackup;
} | {
  ok: false;
  error: string;
} {
  if (!rawJson.trim()) {
    return { ok: false, error: "Backup file is empty." };
  }
  if (rawJson.length > 5_000_000) {
    return { ok: false, error: "Backup file is too large (max 5 MB)." };
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    const result = ResumeBackupSchema.safeParse(parsed);
    if (!result.success) {
      return {
        ok: false,
        error: "Invalid backup format. Please select a JSON backup exported from AI Resume Architect.",
      };
    }
    return { ok: true, data: result.data };
  } catch {
    return { ok: false, error: "Could not parse JSON backup file." };
  }
}
