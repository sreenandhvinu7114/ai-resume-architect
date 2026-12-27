"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ScanSearch,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { aiFetch, useSessionStore } from "@/store/useSessionStore";
import { analyzeResumeAts } from "@/lib/ats/scorer";
import { createId, createTrackedText, resumeToPlainText } from "@/lib/resume/defaults";
import type { AtsInsightsAIResponse, TailorAIResponse } from "@/lib/schemas/api";
import type { SectionKey } from "@/lib/schemas/resume";
import { ConsentModal } from "@/components/layout/AppShell";
import { Badge, Button, Card, Textarea } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export default function AtsPage() {
  const router = useRouter();
  const activeVersion = useResumeStore((s) => s.getActiveVersion());
  const setJobDescription = useResumeStore((s) => s.setJobDescription);
  const setAtsResult = useResumeStore((s) => s.setAtsResult);
  const createVersion = useResumeStore((s) => s.createVersion);
  const updateActiveResume = useResumeStore((s) => s.updateActiveResume);
  const aiConsent = useResumeStore((s) => s.aiConsent);
  const setAiConsent = useResumeStore((s) => s.setAiConsent);
  const pushToast = useResumeStore((s) => s.pushToast);

  const [insights, setInsights] = useState<AtsInsightsAIResponse | null>(null);
  const [tailorResult, setTailorResult] = useState<TailorAIResponse | null>(null);
  const [busy, setBusy] = useState<"insights" | "tailor" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const pendingCb = useRef<(() => void) | null>(null);

  const result = activeVersion.latestAtsResult;
  const jd = activeVersion.jobDescription;

  const requireConsent = (cb: () => void) => {
    if (aiConsent === "accepted" && useSessionStore.getState().hasValidConsentToken()) {
      cb();
      return;
    }
    pendingCb.current = cb;
    setConsentOpen(true);
  };

  const runDeterministicCheck = () => {
    setErrorMsg(null);
    const res = analyzeResumeAts(activeVersion.resume, jd);
    setAtsResult(res);
    pushToast(`Estimated ATS score: ${res.totalScore}/100`, "success");
    return res;
  };

  const runAiInsights = async () => {
    const current = result ?? runDeterministicCheck();
    setBusy("insights");
    setErrorMsg(null);
    try {
      const res = await aiFetch("/api/ats-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText: resumeToPlainText(activeVersion.resume) || "Empty resume",
          jobDescription: jd,
          targetRole: activeVersion.resume.meta.targetRole,
          missingKeywords: current.missingKeywords,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message || en.errors.generic);
        return;
      }
      setInsights(data as AtsInsightsAIResponse);
    } catch {
      setErrorMsg(en.errors.generic);
    } finally {
      setBusy(null);
    }
  };

  const runTailor = async () => {
    if (jd.trim().length < 20) {
      setErrorMsg("Please paste a job description (at least 20 characters) before tailoring.");
      return;
    }
    setBusy("tailor");
    setErrorMsg(null);
    try {
      const res = await aiFetch("/api/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume: activeVersion.resume,
          jobDescription: jd,
          targetRole: activeVersion.resume.meta.targetRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message || en.errors.generic);
        return;
      }
      setTailorResult(data as TailorAIResponse);
    } catch {
      setErrorMsg(en.errors.generic);
    } finally {
      setBusy(null);
    }
  };

  const applyTailorToNewVersion = () => {
    if (!tailorResult) return;
    const base = structuredClone(activeVersion.resume);
    const label = `${activeVersion.name} — Tailored`;
    createVersion(label, base);

    updateActiveResume((r) => {
      const validSections = new Set(r.meta.sectionOrder);
      const suggested = tailorResult.suggestedSectionOrder.filter((s): s is SectionKey =>
        validSections.has(s as SectionKey)
      );
      const mergedOrder: SectionKey[] = [
        ...suggested,
        ...r.meta.sectionOrder.filter((s) => !suggested.includes(s)),
      ];

      const summary = tailorResult.rewrittenSummary
        ? r.basics.summary
          ? {
              ...r.basics.summary,
              improvedText: tailorResult.rewrittenSummary,
              activeText: "improved" as const,
            }
          : createTrackedText(tailorResult.rewrittenSummary, "chat", "approved")
        : r.basics.summary;

      const patchMap = new Map(
        tailorResult.rephrasedBullets.map((b) => [b.bulletId, b.improvedText])
      );

      const patchList = (list: typeof r.experience) =>
        list.map((entry) => ({
          ...entry,
          bullets: entry.bullets.map((bl) => {
            const improved = patchMap.get(bl.id);
            return improved
              ? { ...bl, improvedText: improved, activeText: "improved" as const }
              : bl;
          }),
        }));

      return {
        ...r,
        meta: { ...r.meta, sectionOrder: mergedOrder },
        basics: { ...r.basics, summary },
        experience: patchList(r.experience),
        internships: patchList(r.internships),
        projects: r.projects.map((p) => ({
          ...p,
          bullets: p.bullets.map((bl) => {
            const improved = patchMap.get(bl.id);
            return improved
              ? { ...bl, improvedText: improved, activeText: "improved" as const }
              : bl;
          }),
        })),
      };
    });

    pushToast(`Created "${label}" using only your real facts.`, "success");
    router.push("/workspace");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{en.ats.title}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{en.ats.subtitle}</p>
        <p className="mt-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 px-3.5 py-2 text-zinc-600 dark:text-zinc-400">
          {en.ats.disclaimer}
        </p>
      </div>

      <Card className="p-5 space-y-4">
        <div>
          <label
            htmlFor="jd-input"
            className="block text-sm font-medium mb-1.5"
          >
            {en.ats.jdLabel}
          </label>
          <Textarea
            id="jd-input"
            rows={6}
            value={jd}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder={en.ats.jdPlaceholder}
          />
          {!jd.trim() && (
            <p className="mt-1.5 text-xs text-zinc-500">{en.ats.noJdNote}</p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={runDeterministicCheck}>
            <ScanSearch className="h-4 w-4" />
            {en.ats.analyze}
          </Button>
          <Button
            variant="outline"
            disabled={busy !== null}
            onClick={() => requireConsent(() => void runAiInsights())}
          >
            {busy === "insights" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {en.ats.aiInsights}
          </Button>
          <Button
            variant="secondary"
            disabled={busy !== null || jd.trim().length < 20}
            onClick={() => requireConsent(() => void runTailor())}
          >
            {busy === "tailor" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Wand2 className="h-4 w-4" />
            )}
            {en.ats.tailorRole}
          </Button>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200">
            {errorMsg}
          </div>
        )}
      </Card>

      {result && (
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              <div className="text-center sm:text-left shrink-0">
                <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                  Estimated Score
                </p>
                <p className="text-5xl font-bold tracking-tight text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {result.totalScore}
                  <span className="text-lg font-medium text-zinc-400">
                    {" "}
                    {en.ats.scoreOutOf}
                  </span>
                </p>
              </div>

              <div className="flex-1 space-y-3 w-full">
                {result.areas.map((area) => {
                  const pct =
                    area.maxScore > 0 ? Math.round((area.score / area.maxScore) * 100) : 0;
                  return (
                    <div key={area.key} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span>{en.ats.areas[area.key]}</span>
                        <span className="tabular-nums">
                          {area.score} / {area.maxScore}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>

          {result.hasJobDescription && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {en.ats.matchedKeywords} ({result.matchedKeywords.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {result.matchedKeywords.length > 0 ? (
                    result.matchedKeywords.map((kw) => (
                      <Badge key={kw} tone="emerald">
                        {kw}
                      </Badge>
                    ))
                  ) : (
                    <p className="text-xs text-zinc-500">No literal keyword matches yet.</p>
                  )}
                </div>
              </Card>

              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  {en.ats.missingKeywords} ({result.missingKeywords.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {result.missingKeywords.length > 0 ? (
                    result.missingKeywords.map((kw) => (
                      <Badge key={kw} tone="amber">
                        {kw}
                      </Badge>
                    ))
                  ) : (
                    <p className="text-xs text-zinc-500">No missing keywords detected.</p>
                  )}
                </div>
              </Card>
            </div>
          )}

          {result.issues.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-base font-semibold">{en.ats.issuesTitle}</h2>
              <div className="space-y-2.5">
                {result.issues.map((issue, idx) => (
                  <div
                    key={createId(`iss${idx}`)}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 text-sm space-y-1"
                  >
                    <div className="flex items-center gap-2">
                      <Badge
                        tone={
                          issue.severity === "high"
                            ? "rose"
                            : issue.severity === "medium"
                              ? "amber"
                              : "neutral"
                        }
                      >
                        {issue.severity}
                      </Badge>
                      <span className="font-medium">{issue.message}</span>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      Fix: {issue.fix}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {insights && (
        <Card className="p-5 space-y-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            AI Keyword & Advice Insights
          </h2>
          <p className="text-sm text-zinc-700 dark:text-zinc-300">{insights.summary}</p>
          {insights.semanticMatches.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-semibold">Semantic Matches</p>
              <div className="flex flex-wrap gap-1.5">
                {insights.semanticMatches.map((m) => (
                  <Badge key={m} tone="indigo">
                    {m}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {insights.priorityFixes.length > 0 && (
            <ul className="list-disc pl-5 text-xs space-y-1 text-zinc-700 dark:text-zinc-300">
              {insights.priorityFixes.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tailorResult && (
        <Card className="p-5 space-y-4 border-indigo-300 dark:border-indigo-800">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Review Tailored Version</h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                {tailorResult.rationale}
              </p>
            </div>
            <Button variant="primary" onClick={applyTailorToNewVersion}>
              Create Tailored Version
            </Button>
          </div>
          {tailorResult.missingSkillGaps.length > 0 && (
            <div className="text-xs space-y-1">
              <p className="font-semibold text-amber-700 dark:text-amber-400">
                Reported Skill Gaps (NOT added to your resume):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {tailorResult.missingSkillGaps.map((g) => (
                  <Badge key={g} tone="amber">
                    {g}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {tailorResult.rephrasedBullets.length > 0 && (
            <div className="space-y-2 text-xs">
              {tailorResult.rephrasedBullets.map((b) => (
                <div
                  key={b.bulletId}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2"
                >
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-zinc-400">Original</p>
                    <p>{b.originalText}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-emerald-600">Tailored</p>
                    <p>{b.improvedText}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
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
