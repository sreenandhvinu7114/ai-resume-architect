"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  FileJson,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { calculateCompletion } from "@/lib/resume/defaults";
import { compareResumeVersions } from "@/lib/resume/compare";
import {
  buildEvidenceRecordsFromResume,
  detectEvidenceWarnings,
} from "@/lib/evidence/engine";
import { downloadJsonBackup, parseAndValidateBackup } from "@/lib/export/json-backup";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export default function DashboardPage() {
  const router = useRouter();
  const importRef = useRef<HTMLInputElement>(null);

  const versions = useResumeStore((s) => s.versions);
  const activeVersionId = useResumeStore((s) => s.activeVersionId);
  const createVersion = useResumeStore((s) => s.createVersion);
  const duplicateVersion = useResumeStore((s) => s.duplicateVersion);
  const renameVersion = useResumeStore((s) => s.renameVersion);
  const deleteVersion = useResumeStore((s) => s.deleteVersion);
  const setActiveVersion = useResumeStore((s) => s.setActiveVersion);
  const importBackupVersions = useResumeStore((s) => s.importBackupVersions);
  const pushToast = useResumeStore((s) => s.pushToast);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [compareLeftId, setCompareLeftId] = useState<string>("");
  const [compareRightId, setCompareRightId] = useState<string>("");

  const activeVer = versions.find((v) => v.id === activeVersionId) ?? versions[0]!;
  const evidenceRecords = buildEvidenceRecordsFromResume(activeVer.resume);
  const evidenceWarnings = detectEvidenceWarnings(activeVer.resume);

  const leftVer = versions.find((v) => v.id === compareLeftId) ?? versions[0];
  const rightVer = versions.find((v) => v.id === compareRightId) ?? versions[1];
  const comparison =
    leftVer && rightVer && leftVer.id !== rightVer.id
      ? compareResumeVersions(leftVer, rightVer)
      : null;

  const handleImport = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed = parseAndValidateBackup(raw);
      if (!parsed.ok) {
        pushToast(parsed.error, "error");
        return;
      }
      importBackupVersions(parsed.data.versions, parsed.data.activeVersionId);
      pushToast(`Imported ${parsed.data.versions.length} version(s) from backup.`, "success");
    } catch {
      pushToast("Could not read JSON backup file.", "error");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{en.dashboard.title}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {en.dashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => importRef.current?.click()}>
            <Upload className="h-4 w-4" />
            {en.dashboard.importBackup}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              downloadJsonBackup(versions, activeVersionId);
              pushToast("Exported all versions to JSON backup.", "success");
            }}
          >
            <FileJson className="h-4 w-4" />
            {en.dashboard.exportBackup}
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              createVersion();
              router.push("/workspace");
            }}
          >
            <Plus className="h-4 w-4" />
            {en.dashboard.newVersion}
          </Button>
        </div>

        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleImport(file);
          }}
        />
      </div>

      <p className="text-xs text-zinc-500">{en.dashboard.versionCountNote}</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {versions.map((v) => {
          const completion = calculateCompletion(v.resume);
          const isActive = v.id === activeVersionId;
          return (
            <Card
              key={v.id}
              className={`p-5 space-y-4 ${isActive ? "ring-2 ring-indigo-600" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                {renamingId === v.id ? (
                  <div className="flex gap-1.5 flex-1">
                    <Input
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          renameVersion(v.id, renameText);
                          setRenamingId(null);
                        }
                      }}
                    />
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        renameVersion(v.id, renameText);
                        setRenamingId(null);
                      }}
                    >
                      Save
                    </Button>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold text-base">{v.name}</h2>
                      {isActive && <Badge tone="indigo">{en.dashboard.active}</Badge>}
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {v.resume.meta.targetRole || "Target role not set"}
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-3">
                  <p className="text-zinc-500">{en.dashboard.completion}</p>
                  <p className="text-lg font-bold tabular-nums mt-0.5">{completion}%</p>
                </div>
                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-3">
                  <p className="text-zinc-500">{en.dashboard.latestAts}</p>
                  <p className="text-lg font-bold tabular-nums mt-0.5">
                    {v.latestAtsResult ? `${v.latestAtsResult.totalScore}/100` : en.dashboard.notAnalyzed}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setActiveVersion(v.id);
                    router.push("/workspace");
                  }}
                >
                  {en.dashboard.continue}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setRenamingId(v.id);
                    setRenameText(v.name);
                  }}
                >
                  {en.dashboard.rename}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    duplicateVersion(v.id);
                    pushToast("Duplicated resume version.", "success");
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  {en.dashboard.duplicate}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-rose-600"
                  onClick={() => {
                    deleteVersion(v.id);
                    pushToast("Deleted version.", "info");
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {en.dashboard.delete}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Version Comparison */}
      {versions.length >= 2 && (
        <Card className="p-5 space-y-3">
          <h2 className="text-base font-semibold">Compare Resume Versions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              aria-label="Base version"
              value={leftVer?.id ?? ""}
              onChange={(e) => setCompareLeftId(e.target.value)}
              className="min-h-10 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 text-sm"
            >
              {versions.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
            <select
              aria-label="Target version"
              value={rightVer?.id ?? ""}
              onChange={(e) => setCompareRightId(e.target.value)}
              className="min-h-10 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 text-sm"
            >
              {versions.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
          </div>
          {comparison && (
            <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 text-xs space-y-1.5">
              <p><strong>Summary changed:</strong> {comparison.summaryChanged ? "Yes" : "No"}</p>
              <p><strong>Section order changed:</strong> {comparison.sectionOrderChanged ? "Yes" : "No"}</p>
              <p><strong>Skills added ({comparison.skillsAdded.length}):</strong> {comparison.skillsAdded.join(", ") || "None"}</p>
              <p><strong>Skills removed ({comparison.skillsRemoved.length}):</strong> {comparison.skillsRemoved.join(", ") || "None"}</p>
              <p><strong>Entry deltas:</strong> Exp {comparison.experienceDelta >= 0 ? `+${comparison.experienceDelta}` : comparison.experienceDelta} · Projects {comparison.projectsDelta >= 0 ? `+${comparison.projectsDelta}` : comparison.projectsDelta} · Certs {comparison.certificationsDelta >= 0 ? `+${comparison.certificationsDelta}` : comparison.certificationsDelta}</p>
              {comparison.atsDelta !== null && (
                <p><strong>ATS score delta:</strong> {comparison.atsDelta >= 0 ? `+${comparison.atsDelta}` : comparison.atsDelta}</p>
              )}
            </div>
          )}
        </Card>
      )}

      {/* Evidence Ledger & Contradiction Warnings */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Evidence Ledger ({activeVer.name})</h2>
          <Badge tone="neutral">{evidenceRecords.length} record(s) — unverified provenance only</Badge>
        </div>
        <p className="text-xs text-zinc-500">
          Tracks source and confirmation status for every resume claim. Document extraction and user declarations are never represented as independent third-party verification.
        </p>

        {evidenceWarnings.length > 0 && (
          <div className="space-y-1.5">
            {evidenceWarnings.map((w, i) => (
              <div key={i} className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                <strong>[{w.severity.toUpperCase()}]</strong> {w.message}
              </div>
            ))}
          </div>
        )}

        {evidenceRecords.length > 0 && (
          <div className="max-h-56 overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
            {evidenceRecords.slice(0, 25).map((ev) => (
              <div key={ev.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-medium">{ev.claim}</span>
                  <span className="text-zinc-500 ml-2">({ev.category} · {ev.sourceReference})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge tone={ev.confirmationStatus === "confirmed" ? "emerald" : "amber"}>
                    {ev.confirmationStatus}
                  </Badge>
                  <Badge tone="neutral">
                    {ev.verificationStatus === "extracted_from_source_unverified"
                      ? "Extracted (unverified)"
                      : "User-declared (unverified)"}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
