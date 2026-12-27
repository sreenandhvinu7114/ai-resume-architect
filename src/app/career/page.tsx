"use client";

import { useRef, useState } from "react";
import { Compass, Loader2, Sparkles } from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { aiFetch, useSessionStore } from "@/store/useSessionStore";
import { resumeToPlainText } from "@/lib/resume/defaults";
import type { CareerAIResponse, CareerAction } from "@/lib/schemas/api";
import { ConsentModal } from "@/components/layout/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export default function CareerPage() {
  const activeVersion = useResumeStore((s) => s.getActiveVersion());
  const aiConsent = useResumeStore((s) => s.aiConsent);
  const setAiConsent = useResumeStore((s) => s.setAiConsent);
  const pushToast = useResumeStore((s) => s.pushToast);

  const [selected, setSelected] = useState<CareerAction | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CareerAIResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const pendingCb = useRef<(() => void) | null>(null);

  const requireConsent = (cb: () => void) => {
    if (aiConsent === "accepted" && useSessionStore.getState().hasValidConsentToken()) {
      cb();
      return;
    }
    pendingCb.current = cb;
    setConsentOpen(true);
  };

  const runAction = async (action: CareerAction) => {
    const resumeText = resumeToPlainText(activeVersion.resume);
    if (resumeText.trim().length < 15) {
      setErrorMsg("Add resume details first in Resume Studio or Editor so recommendations stay factual.");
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

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Compass className="h-6 w-6 text-indigo-600" />
          AI Career Intelligence
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Evidence-grounded role recommendations, skill gap analysis, LinkedIn copy, objectives, and fresher project coaching. Does not guarantee employment, salary, or invent labour-market statistics.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {en.career.actions.map((act) => (
          <Card
            key={act.id}
            className={`p-4 flex flex-col justify-between gap-3 ${selected === act.id ? "ring-2 ring-indigo-600" : ""}`}
          >
            <div>
              <h2 className="text-sm font-semibold flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                {act.label}
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">{act.desc}</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() => requireConsent(() => void runAction(act.id as CareerAction))}
            >
              Run Guidance
            </Button>
          </Card>
        ))}
      </div>

      {loading && (
        <Card className="p-6 flex items-center justify-center gap-2 text-sm text-zinc-600">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
          Analyzing supplied resume facts…
        </Card>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {result && (
        <Card className="p-5 space-y-4">
          <div>
            <Badge tone="indigo">AI-Generated Advisory Recommendation</Badge>
            <h2 className="text-lg font-semibold mt-2">{result.title}</h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 mt-1">{result.overview}</p>
          </div>
          <div className="space-y-2.5">
            {result.suggestions.map((s, idx) => (
              <div key={idx} className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="neutral">{s.label}</Badge>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      navigator.clipboard?.writeText(s.suggestedText).catch(() => {});
                      pushToast("Copied suggestion to clipboard.", "success");
                    }}
                  >
                    Copy
                  </Button>
                </div>
                <p className="text-sm whitespace-pre-wrap">{s.suggestedText}</p>
                {s.note && <p className="text-xs text-zinc-500">{s.note}</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      <ConsentModal
        open={consentOpen}
        onAccept={() => {
          setAiConsent("accepted");
          setConsentOpen(false);
          const cb = pendingCb.current;
          pendingCb.current = null;
          if (cb) cb();
        }}
        onDecline={() => {
          setAiConsent("declined");
          setConsentOpen(false);
          pendingCb.current = null;
        }}
      />
    </div>
  );
}
