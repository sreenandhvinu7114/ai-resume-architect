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
    </div>
  );
}
