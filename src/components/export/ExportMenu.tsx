"use client";

import { useState } from "react";
import { Download, FileJson, FileText, Loader2, Printer } from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { canExportResume } from "@/lib/resume/defaults";
import { buildExportFileName } from "@/lib/export/filenames";
import { downloadJsonBackup } from "@/lib/export/json-backup";
import { Button, Modal } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export function ExportMenu({ compact = false }: { compact?: boolean }) {
  const versions = useResumeStore((s) => s.versions);
  const activeVersionId = useResumeStore((s) => s.activeVersionId);
  const pushToast = useResumeStore((s) => s.pushToast);

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"pdf" | "docx" | null>(null);

  const activeVersion = versions.find((v) => v.id === activeVersionId) ?? versions[0]!;
  const exportReady = canExportResume(activeVersion.resume);

  const handlePdf = async () => {
    if (!exportReady) {
      pushToast(en.export.missingRequired, "warning");
      return;
    }
    setBusy("pdf");
    try {
      const { exportResumeToPdf } = await import("@/lib/export/pdf-export");
      const name = buildExportFileName(activeVersion.resume, activeVersion.name, "pdf");
      await exportResumeToPdf(activeVersion.resume, name);
      pushToast(`Downloaded ${name}`, "success");
      setOpen(false);
    } catch {
      pushToast("Could not generate PDF. You can also try Print / Save PDF.", "error");
    } finally {
      setBusy(null);
    }
  };

  const handleDocx = async () => {
    if (!exportReady) {
      pushToast(en.export.missingRequired, "warning");
      return;
    }
    setBusy("docx");
    try {
      const { exportResumeToDocx } = await import("@/lib/export/docx-export");
      const name = buildExportFileName(activeVersion.resume, activeVersion.name, "docx");
      await exportResumeToDocx(activeVersion.resume, name);
      pushToast(`Downloaded ${name}`, "success");
      setOpen(false);
    } catch {
      pushToast("Could not generate DOCX. Please try again.", "error");
    } finally {
      setBusy(null);
    }
  };

  const handlePrint = () => {
    setOpen(false);
    setTimeout(() => window.print(), 150);
  };

  const handleBackup = () => {
    const fileName = buildExportFileName(activeVersion.resume, "backup", "json");
    downloadJsonBackup(versions, activeVersionId, fileName);
    pushToast(`Downloaded ${fileName} (${versions.length} version(s))`, "success");
    setOpen(false);
  };

  return (
    <>
      <Button
        variant="primary"
        size={compact ? "sm" : "md"}
        onClick={() => setOpen(true)}
      >
        <Download className="h-4 w-4" />
        <span>{en.nav.export}</span>
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={en.export.title}
        description={
          exportReady
            ? `${activeVersion.name} — ready to export in your browser.`
            : en.export.missingRequired
        }
      >
        <div className="space-y-2.5">
          <Button
            variant="primary"
            className="w-full justify-start"
            disabled={!exportReady || busy !== null}
            onClick={handlePdf}
          >
            {busy === "pdf" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            <span>{busy === "pdf" ? en.export.generating : en.export.pdf}</span>
          </Button>

          <Button
            variant="outline"
            className="w-full justify-start"
            disabled={!exportReady || busy !== null}
            onClick={handleDocx}
          >
            {busy === "docx" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            <span>{busy === "docx" ? en.export.generating : en.export.docx}</span>
          </Button>

          <Button
            variant="outline"
            className="w-full justify-start"
            disabled={!exportReady}
            onClick={handlePrint}
          >
            <Printer className="h-4 w-4" />
            <span>{en.export.print}</span>
          </Button>

          <div className="border-t border-zinc-200 dark:border-zinc-800 pt-2.5 mt-2.5">
            <Button
              variant="secondary"
              className="w-full justify-start"
              onClick={handleBackup}
            >
              <FileJson className="h-4 w-4" />
              <span>{en.export.jsonBackup}</span>
            </Button>
          </div>

          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 pt-1">
            {en.export.iosNote}
          </p>
        </div>
      </Modal>
    </>
  );
}
