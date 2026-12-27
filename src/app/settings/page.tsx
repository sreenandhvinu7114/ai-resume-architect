"use client";

import { useState } from "react";
import { Activity, AlertTriangle, Keyboard, Lock, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { useResumeStore, type ThemePreference } from "@/store/useResumeStore";
import { useSessionStore } from "@/store/useSessionStore";
import { ClearDataDialog } from "@/components/layout/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export default function SettingsPage() {
  const theme = useResumeStore((s) => s.theme);
  const setTheme = useResumeStore((s) => s.setTheme);
  const language = useResumeStore((s) => s.language);
  const aiStatus = useResumeStore((s) => s.aiStatus);
  const consentToken = useSessionStore((s) => s.consentToken);
  const consentExpiresAt = useSessionStore((s) => s.consentExpiresAt);
  const consentProvider = useSessionStore((s) => s.consentProvider);
  const transmissions = useSessionStore((s) => s.transmissions);
  const clearServerConsent = useSessionStore((s) => s.clearServerConsent);
  const pushToast = useResumeStore((s) => s.pushToast);
  const [clearOpen, setClearOpen] = useState(false);

  const hasConsent = Boolean(consentToken && consentExpiresAt);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Privacy Dashboard & Settings</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Inspect active consent tokens, provider eligibility, transmission counts, and non-personal preferences.
        </p>
      </div>

      {/* Live Privacy Dashboard */}
      <Card className="p-5 space-y-4">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Lock className="h-4 w-4 text-emerald-600" />
          Live Privacy & Consent Status
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 space-y-1">
            <p className="text-zinc-500">Storage Mode</p>
            <p className="font-semibold text-emerald-700 dark:text-emerald-400">
              In-Memory Only (No Database)
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 space-y-1">
            <p className="text-zinc-500">Server-Verified Consent Token</p>
            <p className="font-semibold">
              {hasConsent ? `Active (${consentProvider})` : "Not Granted"}
            </p>
            {hasConsent && consentExpiresAt && (
              <p className="text-[11px] text-zinc-500">
                Expires {new Date(consentExpiresAt).toLocaleTimeString()}
              </p>
            )}
          </div>
        </div>

        {hasConsent && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              clearServerConsent();
              pushToast("Revoked in-memory AI consent token.", "info");
            }}
          >
            Revoke AI Consent Token
          </Button>
        )}

        <div className="space-y-2 border-t border-zinc-200 dark:border-zinc-800 pt-3">
          <h3 className="text-xs font-semibold flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 text-indigo-600" />
            Session AI Transmission Log (Metadata Only — No Content Stored)
          </h3>
          {transmissions.length === 0 ? (
            <p className="text-xs text-zinc-500">Zero external AI transmissions this session.</p>
          ) : (
            <div className="max-h-36 overflow-y-auto space-y-1 text-[11px]">
              {transmissions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-2.5 py-1.5"
                >
                  <span className="font-mono">{tx.endpoint}</span>
                  <span className="text-zinc-500">{tx.byteSize} bytes · {tx.provider}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">{en.settings.theme}</h2>
          <div className="inline-flex rounded-xl border border-zinc-200 dark:border-zinc-800 p-1 gap-1">
            {(["light", "dark", "system"] as ThemePreference[]).map((opt) => (
              <Button
                key={opt}
                size="sm"
                variant={theme === opt ? "primary" : "ghost"}
                onClick={() => setTheme(opt)}
              >
                {en.settings[opt]}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-1 pt-2 border-t border-zinc-200 dark:border-zinc-800">
          <h2 className="text-sm font-semibold">{en.settings.language}</h2>
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            English UI ({language}) · 8 resume heading languages (including Arabic RTL) in Live Preview.
          </p>
        </div>

        <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
          <h2 className="text-sm font-semibold">{en.settings.aiStatus}</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone={aiStatus.configured ? "emerald" : "amber"}>
              {aiStatus.configured ? "Configured" : "Not configured"}
            </Badge>
            <span className="text-zinc-600 dark:text-zinc-400">
              Provider: {aiStatus.provider}
              {aiStatus.model ? ` · Model: ${aiStatus.model}` : ""}
            </span>
          </div>
          {aiStatus.provider.includes("gemini") && (
            <p className="flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Google Gemini Developer API terms restrict apps likely to be accessed by users under 18. For broad public commercial SaaS use, configure Vertex AI or another enterprise-licensed provider.
              </span>
            </p>
          )}
        </div>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          {en.settings.privacyTitle}
        </h2>
        <ul className="space-y-2 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 list-disc pl-5">
          {en.settings.privacyPoints.map((pt, i) => (
            <li key={i}>{pt}</li>
          ))}
        </ul>

        <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800">
          <Button variant="danger" onClick={() => setClearOpen(true)}>
            <Trash2 className="h-4 w-4" />
            {en.nav.clearAll}
          </Button>
        </div>
      </Card>

      <Card className="p-5 space-y-2">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-indigo-600" />
          {en.settings.pwaTitle}
        </h2>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
          {en.settings.iosInstallHint}
        </p>
      </Card>

      <Card className="p-5 space-y-2">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Keyboard className="h-4 w-4 text-indigo-600" />
          {en.settings.shortcutsTitle}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-zinc-600 dark:text-zinc-400">
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Alt+1</kbd> Studio</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Alt+2</kbd> Editor</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Alt+3</kbd> Templates</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Alt+4</kbd> ATS Check</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Alt+5</kbd> Dashboard</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Esc</kbd> Close Modal</span>
        </div>
      </Card>

      <ClearDataDialog open={clearOpen} onClose={() => setClearOpen(false)} />
    </div>
  );
}
