"use client";

import { useRef, useState } from "react";
import { AlertCircle, Eye, MessageSquare, Paperclip } from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { useSessionStore } from "@/store/useSessionStore";
import { canExportResume } from "@/lib/resume/defaults";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { ResumePreview } from "@/components/resume/ResumePreview";
import { UploadModal } from "@/components/upload/UploadModal";
import { CareerAssistantModal } from "@/components/career/CareerAssistantModal";
import { ExportMenu } from "@/components/export/ExportMenu";
import { ConsentModal } from "@/components/layout/AppShell";
import { Badge, Button, cn } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export default function WorkspacePage() {
  const activeVersion = useResumeStore((s) => s.getActiveVersion());
  const aiConsent = useResumeStore((s) => s.aiConsent);
  const setAiConsent = useResumeStore((s) => s.setAiConsent);
  const aiStatus = useResumeStore((s) => s.aiStatus);

  const [mobileTab, setMobileTab] = useState<"chat" | "preview">("chat");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [careerOpen, setCareerOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

  const requireConsent = (callback: () => void) => {
    if (aiConsent === "accepted" && useSessionStore.getState().hasValidConsentToken()) {
      callback();
      return;
    }
    pendingActionRef.current = callback;
    setConsentOpen(true);
  };

  const handleConsentAccept = () => {
    setAiConsent("accepted");
    setConsentOpen(false);
    const cb = pendingActionRef.current;
    pendingActionRef.current = null;
    if (cb) cb();
  };

  const handleConsentDecline = () => {
    setAiConsent("declined");
    setConsentOpen(false);
    pendingActionRef.current = null;
  };

  const exportReady = canExportResume(activeVersion.resume);

  return (
    <div className="mx-auto max-w-screen-2xl px-3 sm:px-5 py-3 sm:py-4 flex flex-col gap-3">
      {/* Compact Workspace Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h1 className="text-base sm:text-lg font-semibold tracking-tight truncate">
            {activeVersion.name}
          </h1>
          {activeVersion.resume.meta.targetRole && (
            <Badge tone="indigo">{activeVersion.resume.meta.targetRole}</Badge>
          )}
          {!exportReady && (
            <span className="hidden lg:inline text-xs text-zinc-500">
              {en.workspace.exportRequiredNote}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setUploadOpen(true)}>
            <Paperclip className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{en.workspace.upload}</span>
          </Button>
          <ExportMenu compact />
        </div>
      </div>

      {/* Clear temporary notice & AI unavailable notice */}
      {aiStatus.checked && !aiStatus.configured && (
        <div className="no-print flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{en.app.aiUnavailableBanner}</span>
        </div>
      )}

      {/* Mobile / Portrait Tablet Tabs */}
      <div className="no-print lg:hidden grid grid-cols-2 gap-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900 p-1">
        <button
          type="button"
          onClick={() => setMobileTab("chat")}
          className={cn(
            "min-h-10 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer",
            mobileTab === "chat"
              ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs"
              : "text-zinc-600 dark:text-zinc-400"
          )}
        >
          <MessageSquare className="h-4 w-4" />
          {en.workspace.chatTab}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("preview")}
          className={cn(
            "min-h-10 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer",
            mobileTab === "preview"
              ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs"
              : "text-zinc-600 dark:text-zinc-400"
          )}
        >
          <Eye className="h-4 w-4" />
          {en.workspace.previewTab}
        </button>
      </div>

      {/* Adaptive Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div
          className={cn(
            "no-print lg:col-span-5 xl:col-span-5 h-[calc(100dvh-14.5rem)] lg:h-[calc(100dvh-9rem)] min-h-[420px]",
            mobileTab === "chat" ? "block" : "hidden lg:block"
          )}
        >
          <ChatPanel
            onOpenUpload={() => setUploadOpen(true)}
            onOpenCareer={() => setCareerOpen(true)}
            requireConsent={requireConsent}
          />
        </div>

        <div
          className={cn(
            "lg:col-span-7 xl:col-span-7 lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto pb-4",
            mobileTab === "preview" ? "block" : "hidden lg:block"
          )}
        >
          <ResumePreview resume={activeVersion.resume} />
        </div>
      </div>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        requireConsent={requireConsent}
      />

      <CareerAssistantModal
        open={careerOpen}
        onClose={() => setCareerOpen(false)}
        requireConsent={requireConsent}
      />

      <ConsentModal
        open={consentOpen}
        onAccept={handleConsentAccept}
        onDecline={handleConsentDecline}
      />
    </div>
  );
}
