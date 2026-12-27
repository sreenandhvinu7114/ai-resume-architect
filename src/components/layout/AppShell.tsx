"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  Compass,
  FileText,
  FolderKanban,
  GitBranch,
  LayoutTemplate,
  Loader2,
  MessageSquare,
  Mic,
  Moon,
  PenLine,
  ScanSearch,
  Settings,
  ShieldAlert,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { useSessionStore } from "@/store/useSessionStore";
import { useJobStore } from "@/store/useJobStore";
import { Button, Modal, cn } from "@/components/ui/primitives";
import { SessionGuard } from "./SessionGuard";
import { en } from "@/i18n/en";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: FolderKanban },
  { href: "/workspace", label: "Studio", icon: MessageSquare },
  { href: "/editor", label: "Editor", icon: PenLine },
  { href: "/ats", label: "ATS", icon: ScanSearch },
  { href: "/applications", label: "Jobs", icon: Briefcase },
  { href: "/career", label: "Career", icon: Compass },
  { href: "/interviews", label: "Interviews", icon: Mic },
  { href: "/portfolio", label: "GitHub", icon: GitBranch },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/settings", label: "Privacy", icon: Settings },
] as const;

const MOBILE_PRIMARY_NAV = [
  { href: "/workspace", label: "Studio", icon: MessageSquare },
  { href: "/editor", label: "Editor", icon: PenLine },
  { href: "/ats", label: "ATS", icon: ScanSearch },
  { href: "/applications", label: "Jobs", icon: Briefcase },
  { href: "/interviews", label: "Interview", icon: Mic },
  { href: "/settings", label: "Privacy", icon: Settings },
] as const;

export function ConsentModal({
  open,
  onAccept,
  onDecline,
}: {
  open: boolean;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const [checked, setChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const setServerConsent = useSessionStore((s) => s.setServerConsent);
  const aiStatus = useResumeStore((s) => s.aiStatus);

  const handleGrant = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ageConfirmed: true,
          acceptedTerms: true,
          purposes: [
            "chat",
            "extract",
            "ocr",
            "ats",
            "tailor",
            "career",
            "interview",
            "cover_letter",
            "github_analysis",
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.token) {
        setErrorMsg(data?.error?.message || "Could not obtain server consent token.");
        return;
      }
      setServerConsent({
        token: data.token,
        expiresAt: data.expiresAt,
        provider: data.provider,
      });
      setChecked(false);
      onAccept();
    } catch {
      setErrorMsg("Network error while verifying consent with the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onDecline} title={en.consent.title} maxWidth="max-w-xl">
      <div className="space-y-4 text-sm text-zinc-700 dark:text-zinc-300">
        <p>{en.consent.intro}</p>
        <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/30 px-3.5 py-2.5 text-xs">
          <strong>Configured provider:</strong> {aiStatus.provider || "gemini-developer"}
          {aiStatus.model ? ` (${aiStatus.model})` : ""} · Consent is verified server-side via a short-lived signed session token (never stored in cookies or localStorage).
        </div>
        <ul className="space-y-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 text-xs leading-relaxed">
          {en.consent.bullets.map((bullet, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>

        <label className="flex items-start gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-1 h-4 w-4 rounded accent-indigo-600"
          />
          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
            {en.consent.checkbox}
          </span>
        </label>

        {errorMsg && (
          <p className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
            {errorMsg}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onDecline} disabled={loading}>
            {en.consent.decline}
          </Button>
          <Button
            variant="primary"
            disabled={!checked || loading}
            onClick={() => void handleGrant()}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {en.consent.accept}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function ClearDataDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const clearAllData = useResumeStore((s) => s.clearAllData);
  const resetSession = useSessionStore((s) => s.resetSession);
  const clearAllApplications = useJobStore((s) => s.clearAllApplications);
  const pushToast = useResumeStore((s) => s.pushToast);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={en.clearDialog.title}
      description={en.clearDialog.description}
    >
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          {en.clearDialog.cancel}
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            clearAllData();
            resetSession();
            clearAllApplications();
            onClose();
            pushToast("All in-memory resumes, applications, consent tokens, and chats cleared.", "info");
          }}
        >
          <Trash2 className="h-4 w-4" />
          {en.clearDialog.confirm}
        </Button>
      </div>
    </Modal>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const theme = useResumeStore((s) => s.theme);
  const setTheme = useResumeStore((s) => s.setTheme);
  const toasts = useResumeStore((s) => s.toasts);
  const dismissToast = useResumeStore((s) => s.dismissToast);
  const [clearOpen, setClearOpen] = useState(false);

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.contains("dark");
    setTheme(isDark ? "light" : "dark");
  };

  return (
    <div className="dvh-screen flex flex-col">
      <SessionGuard />

      <header className="no-print sticky top-0 z-30 h-14 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-screen-2xl items-center justify-between gap-2 px-3 sm:px-5">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight text-sm whitespace-nowrap shrink-0"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <FileText className="h-4 w-4" />
            </span>
            <span className="hidden sm:inline">{en.app.name}</span>
            <span className="hidden xl:inline text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
              2.0
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-0.5 overflow-x-auto max-w-full"
          >
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap",
                    active
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                      : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 hover:text-zinc-900 dark:hover:text-zinc-100"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={`Toggle theme (currently ${theme})`}
              title="Toggle light/dark mode"
            >
              <Sun className="h-4 w-4 hidden dark:block" />
              <Moon className="h-4 w-4 block dark:hidden" />
            </Button>

            {!isLanding && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setClearOpen(true)}
                className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{en.nav.clearAll}</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className={cn("flex-1", !isLanding && "pb-16 lg:pb-0")}>{children}</main>

      {!isLanding && (
        <nav
          aria-label="Mobile navigation"
          className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md pb-safe"
        >
          <div className="grid grid-cols-6 gap-0.5 px-1 pt-1">
            {MOBILE_PRIMARY_NAV.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "flex flex-col items-center justify-center min-h-11 rounded-xl py-1 px-0.5 text-[10px] font-medium transition-colors",
                    active
                      ? "text-indigo-700 dark:text-indigo-300 bg-indigo-50/80 dark:bg-indigo-500/15"
                      : "text-zinc-500 dark:text-zinc-400"
                  )}
                >
                  <Icon className="h-4 w-4 mb-0.5" />
                  <span className="truncate max-w-full">{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="no-print fixed top-16 right-3 sm:right-5 z-50 flex flex-col gap-2 max-w-xs sm:max-w-sm w-full pointer-events-none"
        >
          {toasts.map((t) => {
            const colors = {
              info: "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900",
              success: "border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950",
              warning: "border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950",
              error: "border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950",
            };
            return (
              <div
                key={t.id}
                className={cn(
                  "pointer-events-auto flex items-start justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs shadow-md",
                  colors[t.tone]
                )}
              >
                <span className="leading-snug">{t.message}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <ClearDataDialog open={clearOpen} onClose={() => setClearOpen(false)} />
    </div>
  );
}
