"use client";

import { useState } from "react";
import { Check, Loader2, Sparkles } from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { aiFetch } from "@/store/useSessionStore";
import { resumeToPlainText } from "@/lib/resume/defaults";
import { createId, createTrackedText } from "@/lib/resume/defaults";
import type { CareerAIResponse, CareerAction } from "@/lib/schemas/api";
import { Badge, Button, Modal } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export function CareerAssistantModal({
  open,
  onClose,
  requireConsent,
}: {
  open: boolean;
  onClose: () => void;
  requireConsent: (cb: () => void) => void;
}) {
  const activeVersion = useResumeStore((s) => s.getActiveVersion());
  const updateActiveResume = useResumeStore((s) => s.updateActiveResume);
  const pushToast = useResumeStore((s) => s.pushToast);

  const [selected, setSelected] = useState<CareerAction | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CareerAIResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runAction = async (action: CareerAction) => {
    const resumeText = resumeToPlainText(activeVersion.resume);
    if (resumeText.trim().length < 15) {
      setErrorMsg("Add some resume details first (at least name and a section or two) so the assistant has real facts to work from.");
      return;
    }

    setSelected(action);
    setLoading(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const res = await aiFetch("/api/career", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          resumeText,
          targetRole: activeVersion.resume.meta.targetRole,
          experienceLevel: activeVersion.resume.meta.experienceLevel,
          jobDescription: activeVersion.jobDescription || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message || en.errors.generic);
        return;
      }
      setResult(data as CareerAIResponse);
    } catch {
      setErrorMsg(en.errors.generic);
    } finally {
      setLoading(false);
    }
  };

  const applySuggestion = (label: string, text: string) => {
    if (selected === "headlines") {
      updateActiveResume((r) => ({
        ...r,
        basics: {
          ...r.basics,
          headline: createTrackedText(text, "chat", "approved"),
        },
      }));
      pushToast("Updated resume headline.", "success");
    } else if (selected === "objectives") {
      updateActiveResume((r) => ({
        ...r,
        basics: {
          ...r.basics,
          summary: createTrackedText(text, "chat", "approved"),
        },
      }));
      pushToast("Updated resume summary / objective.", "success");
    } else {
      navigator.clipboard?.writeText(text).catch(() => {});
      pushToast(`Copied "${label}" to clipboard.`, "success");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={en.career.title}
      description={en.career.subtitle}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {en.career.actions.map((act) => (
            <button
              key={act.id}
              type="button"
              disabled={loading}
              onClick={() => requireConsent(() => void runAction(act.id as CareerAction))}
              className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                selected === act.id
                  ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40"
                  : "border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
              }`}
            >
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                {act.label}
              </div>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">{act.desc}</p>
            </button>
          ))}
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-zinc-600">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            Generating suggestions from your supplied facts…
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200">
            {errorMsg}
          </div>
        )}

        {result && (
          <div className="space-y-3 border-t border-zinc-200 dark:border-zinc-800 pt-4">
            <div>
              <h3 className="text-sm font-semibold">{result.title}</h3>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {result.overview}
              </p>
            </div>

            {result.suggestions.map((s, idx) => (
              <div
                key={createId(`cs${idx}`)}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/60 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="indigo">{s.label}</Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => applySuggestion(s.label, s.suggestedText)}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {selected === "headlines" || selected === "objectives"
                      ? "Apply"
                      : "Copy"}
                  </Button>
                </div>
                {s.originalText && (
                  <p className="text-xs text-zinc-500 line-through">{s.originalText}</p>
                )}
                <p className="text-xs sm:text-sm whitespace-pre-wrap text-zinc-900 dark:text-zinc-100">
                  {s.suggestedText}
                </p>
                {s.note && <p className="text-[11px] text-zinc-500">{s.note}</p>}
              </div>
            ))}

            {result.questions.length > 0 && (
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 text-xs space-y-1">
                <p className="font-semibold">Questions that could strengthen this:</p>
                {result.questions.map((q, i) => (
                  <p key={i} className="text-zinc-600 dark:text-zinc-400">
                    • {q}
                  </p>
                ))}
              </div>
            )}

            {result.warnings.length > 0 && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                {result.warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
