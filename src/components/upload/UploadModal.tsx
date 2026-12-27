"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  FileUp,
  Loader2,
  ShieldAlert,
  Upload,
  X,
} from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { aiFetch } from "@/store/useSessionStore";
import { validateUploadBytes } from "@/lib/security/file-validate";
import { decorateExtractedItems } from "@/lib/resume/apply-updates";
import type { PreparedImage } from "@/lib/extraction/image-prep";
import type { ExtractedItemType } from "@/lib/schemas/resume";
import { Badge, Button, Input, Modal, cn } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

interface PendingOcrJob {
  fileName: string;
  images: PreparedImage[];
}

export function UploadModal({
  open,
  onClose,
  requireConsent,
}: {
  open: boolean;
  onClose: () => void;
  requireConsent: (callback: () => void) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const resume = useResumeStore((s) => s.getActiveVersion().resume);
  const pendingItems = useResumeStore((s) => s.pendingExtractedItems);
  const setPendingItems = useResumeStore((s) => s.setPendingExtractedItems);
  const updateExtractedItem = useResumeStore((s) => s.updateExtractedItem);
  const applyAcceptedExtractedItems = useResumeStore((s) => s.applyAcceptedExtractedItems);
  const clearPendingExtractedItems = useResumeStore((s) => s.clearPendingExtractedItems);
  const pushToast = useResumeStore((s) => s.pushToast);

  const [dragging, setDragging] = useState(false);
  const [busyText, setBusyText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [ocrJob, setOcrJob] = useState<PendingOcrJob | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const sendExtractionText = async (fileName: string, text: string) => {
    setBusyText("Extracting structured resume facts…");
    setErrorMsg(null);
    try {
      const res = await aiFetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName, mode: "text", text: text.slice(0, 58_000) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message || en.errors.generic);
        return;
      }
      const items = decorateExtractedItems(
        resume,
        (data.items ?? []) as Array<{
          type: ExtractedItemType;
          label: string;
          value: string;
          confidence: number;
          structured?: Record<string, unknown>;
        }>,
        data.fileName || fileName
      );
      setWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      setPendingItems(items);
      if (items.length === 0) {
        pushToast(en.upload.noItems, "info");
      }
    } catch {
      setErrorMsg(en.errors.generic);
    } finally {
      setBusyText(null);
    }
  };

  const runOcrJob = async (job: PendingOcrJob) => {
    setOcrJob(null);
    setBusyText(`Running OCR on ${job.images.length} page(s)…`);
    setErrorMsg(null);
    const collected: Array<{
      type: ExtractedItemType;
      label: string;
      value: string;
      confidence: number;
      structured?: Record<string, unknown>;
    }> = [];
    const collectedWarnings: string[] = [];

    try {
      for (let i = 0; i < job.images.length; i++) {
        const img = job.images[i]!;
        setBusyText(`Running OCR on page ${i + 1} of ${job.images.length}…`);
        const res = await aiFetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: job.images.length > 1 ? `${job.fileName} (p${i + 1})` : job.fileName,
            mode: "ocr",
            imageBase64: img.base64,
            mimeType: img.mimeType,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data?.error?.message || en.errors.generic);
          return;
        }
        if (Array.isArray(data.items)) collected.push(...data.items);
        if (Array.isArray(data.warnings)) collectedWarnings.push(...data.warnings);
      }

      const items = decorateExtractedItems(resume, collected, job.fileName);
      setWarnings(collectedWarnings);
      setPendingItems(items);
    } catch {
      setErrorMsg(en.errors.generic);
    } finally {
      // Clear base64 image buffers from state immediately
      job.images.length = 0;
      setBusyText(null);
    }
  };

  const processFile = async (file: File) => {
    setErrorMsg(null);
    setWarnings([]);
    setBusyText("Validating file in browser…");

    let bytes: Uint8Array | null = null;
    try {
      const buf = await file.arrayBuffer();
      bytes = new Uint8Array(buf);

      const validation = validateUploadBytes(file.name, bytes);
      if (!validation.ok || !validation.kind) {
        const key = (validation.error as keyof typeof en.errors) || "invalidFileType";
        setErrorMsg(en.errors[key] || en.errors.invalidFileType);
        return;
      }

      if (validation.kind === "docx") {
        setBusyText("Extracting DOCX text in browser…");
        const { extractTextFromDocxBytes } = await import("@/lib/extraction/docx-extract");
        const text = await extractTextFromDocxBytes(bytes);
        bytes = null;
        requireConsent(() => {
          void sendExtractionText(file.name, text);
        });
        return;
      }

      if (validation.kind === "pdf") {
        setBusyText("Reading PDF text layer in browser…");
        const { extractTextFromPdfBytes } = await import("@/lib/extraction/pdf-extract");
        const result = await extractTextFromPdfBytes(bytes, false);

        if (result.needsOcr) {
          setBusyText("Preparing scanned pages for OCR confirmation…");
          const ocrResult = await extractTextFromPdfBytes(bytes, true);
          bytes = null;
          if (ocrResult.ocrPages.length === 0) {
            setErrorMsg(en.errors.emptyFile);
            return;
          }
          setOcrJob({ fileName: file.name, images: ocrResult.ocrPages });
          return;
        }

        bytes = null;
        if (result.truncatedPages) {
          setWarnings([
            `Only the first 12 pages of this ${result.pageCount}-page PDF were extracted to keep processing fast and private.`,
          ]);
        }
        requireConsent(() => {
          void sendExtractionText(file.name, result.text);
        });
        return;
      }

      // Image upload -> always resize/compress and ask explicit OCR confirmation
      setBusyText("Resizing image below 4 MB in browser…");
      const { prepareImageFileForOcr } = await import("@/lib/extraction/image-prep");
      const prepared = await prepareImageFileForOcr(file);
      bytes = null;
      setOcrJob({ fileName: file.name, images: [prepared] });
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "passwordProtected") setErrorMsg(en.errors.passwordProtected);
      else if (code === "emptyFile") setErrorMsg(en.errors.emptyFile);
      else if (code === "corruptFile") setErrorMsg(en.errors.corruptFile);
      else setErrorMsg(en.errors.generic);
    } finally {
      // Discard raw file bytes reference immediately in all cases
      bytes = null;
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (cameraInputRef.current) cameraInputRef.current.value = "";
      setBusyText(null);
    }
  };

  const handleSaveReview = () => {
    const count = applyAcceptedExtractedItems();
    pushToast(
      count > 0
        ? `Added ${count} verified item(s) to your resume.`
        : "Review closed. No items were added.",
      count > 0 ? "success" : "info"
    );
    setWarnings([]);
    onClose();
  };

  const acceptAllSafe = () => {
    for (const item of pendingItems) {
      if (!item.conflictWith) {
        updateExtractedItem(item.id, { decision: "accepted" });
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setOcrJob(null);
        setErrorMsg(null);
        onClose();
      }}
      title={pendingItems.length > 0 ? en.upload.reviewTitle : en.upload.title}
      description={pendingItems.length > 0 ? en.upload.reviewSubtitle : en.upload.subtitle}
      maxWidth="max-w-2xl"
    >
      {/* OCR Confirmation Step */}
      {ocrJob && (
        <div className="space-y-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                {en.upload.ocrPromptTitle}
              </p>
              <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {en.upload.ocrPromptBody} ({ocrJob.fileName} — {ocrJob.images.length} resized page(s),{" "}
                {Math.round(
                  ocrJob.images.reduce((sum, img) => sum + img.byteSize, 0) / 1024
                )}{" "}
                KB total).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setOcrJob(null)}>
              {en.upload.ocrCancel}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => requireConsent(() => void runOcrJob(ocrJob))}
            >
              {en.upload.ocrConfirm}
            </Button>
          </div>
        </div>
      )}

      {/* Review Card */}
      {!ocrJob && pendingItems.length > 0 && (
        <div className="space-y-4">
          {warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              {warnings.map((w, i) => (
                <p key={i}>• {w}</p>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <span>{en.upload.discardedNotice}</span>
            <Button variant="outline" size="sm" onClick={acceptAllSafe}>
              <Check className="h-3.5 w-3.5" />
              {en.upload.acceptAll}
            </Button>
          </div>

          <div className="space-y-2.5 max-h-[50dvh] overflow-y-auto pr-1">
            {pendingItems.map((item) => (
              <div
                key={item.id}
                className={cn(
                  "rounded-xl border p-3.5 transition-colors space-y-2",
                  item.decision === "accepted"
                    ? "border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25"
                    : item.decision === "rejected"
                      ? "border-zinc-200 dark:border-zinc-800 opacity-55"
                      : "border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="indigo">{item.label}</Badge>
                    <Badge tone="neutral">
                      {en.upload.sourceLabel}: {item.sourceFile}
                    </Badge>
                    <Badge tone={item.confidence >= 0.75 ? "emerald" : "amber"}>
                      {Math.round(item.confidence * 100)}%
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant={item.decision === "accepted" ? "primary" : "outline"}
                      onClick={() => updateExtractedItem(item.id, { decision: "accepted" })}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {en.upload.accept}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setEditingId(editingId === item.id ? null : item.id)
                      }
                    >
                      {en.upload.edit}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => updateExtractedItem(item.id, { decision: "rejected" })}
                      className="text-rose-600 dark:text-rose-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {editingId === item.id ? (
                  <Input
                    value={item.value}
                    onChange={(e) =>
                      updateExtractedItem(item.id, { value: e.target.value })
                    }
                    aria-label={`Edit ${item.label}`}
                  />
                ) : (
                  <p className="text-sm text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap">
                    {item.value}
                  </p>
                )}

                {item.conflictWith && (
                  <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>
                      {en.upload.conflictLabel}: “{item.conflictWith}”
                    </span>
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <Button
              variant="outline"
              onClick={() => {
                clearPendingExtractedItems();
                setWarnings([]);
              }}
            >
              Discard All
            </Button>
            <Button variant="primary" onClick={handleSaveReview}>
              {en.upload.applySelected} (
              {pendingItems.filter((i) => i.decision === "accepted").length})
            </Button>
          </div>
        </div>
      )}

      {/* Dropzone */}
      {!ocrJob && pendingItems.length === 0 && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void processFile(file);
            }}
            className={cn(
              "rounded-2xl border-2 border-dashed p-8 text-center transition-colors",
              dragging
                ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30"
                : "border-zinc-300 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-950/40"
            )}
          >
            {busyText ? (
              <div className="flex flex-col items-center gap-3 py-4">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                <p className="text-sm font-medium">{busyText}</p>
              </div>
            ) : (
              <>
                <FileUp className="h-9 w-9 mx-auto text-indigo-600 dark:text-indigo-400 mb-3" />
                <p className="text-sm font-medium mb-4">{en.upload.dropHere}</p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <Button
                    variant="primary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-4 w-4" />
                    {en.upload.pickFile}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => cameraInputRef.current?.click()}
                  >
                    <Camera className="h-4 w-4" />
                    {en.upload.camera}
                  </Button>
                </div>
                <p className="mt-4 text-xs text-zinc-500 max-w-md mx-auto">
                  {en.upload.maxSizeNote}
                </p>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
              }}
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200"
            >
              {errorMsg}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
