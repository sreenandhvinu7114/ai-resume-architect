"use client";

import { useState } from "react";
import { Keyboard, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { useResumeStore, type ThemePreference } from "@/store/useResumeStore";
import { ClearDataDialog } from "@/components/layout/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export default function SettingsPage() {
  const theme = useResumeStore((s) => s.theme);
  const setTheme = useResumeStore((s) => s.setTheme);
  const language = useResumeStore((s) => s.language);
  const aiStatus = useResumeStore((s) => s.aiStatus);
  const [clearOpen, setClearOpen] = useState(false);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{en.settings.title}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {en.settings.subtitle}
        </p>
      </div>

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
            English ({language})
          </p>
          <p className="text-xs text-zinc-500">{en.settings.languageNote}</p>
        </div>

        <div className="space-y-1 pt-2 border-t border-zinc-200 dark:border-zinc-800">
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
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Alt+1</kbd> Workspace</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Alt+2</kbd> Editor</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Alt+3</kbd> Templates</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Alt+4</kbd> ATS Check</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Alt+5</kbd> Versions</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">Esc</kbd> Close Modal</span>
        </div>
      </Card>

      <ClearDataDialog open={clearOpen} onClose={() => setClearOpen(false)} />
    </div>
  );
}
