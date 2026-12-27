"use client";

import { useRef, useState } from "react";
import { GitBranch, Loader2, ShieldCheck } from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { aiFetch, useSessionStore } from "@/store/useSessionStore";
import { createId, createTrackedText } from "@/lib/resume/defaults";
import { ConsentModal } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface RepoResult {
  repo: {
    fullName: string;
    url: string;
    description: string;
    topics: string[];
    languages: string[];
    license: string;
    hasReadme: boolean;
    promptInjectionWarning: boolean;
    disclaimer: string;
  };
  readmeExcerpt: string;
  aiSummary: {
    resumeBullets: string[];
    technicalSummary: string;
    portfolioDescription: string;
    interviewQuestions: string[];
    warnings: string[];
  } | null;
}

export default function PortfolioPage() {
  const updateActiveResume = useResumeStore((s) => s.updateActiveResume);
  const aiConsent = useResumeStore((s) => s.aiConsent);
  const setAiConsent = useResumeStore((s) => s.setAiConsent);
  const pushToast = useResumeStore((s) => s.pushToast);

  const [repoUrl, setRepoUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RepoResult | null>(null);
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

  const analyze = async (useAiSummary: boolean) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const fetcher = useAiSummary ? aiFetch : fetch;
      const res = await fetcher("/api/github-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl, useAiSummary }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message || "Could not analyze repository.");
        return;
      }
      setResult(data as RepoResult);
    } catch {
      setErrorMsg("Network error analyzing repository.");
    } finally {
      setBusy(false);
    }
  };

  const addProjectToResume = () => {
    if (!result) return;
    const bullets = result.aiSummary?.resumeBullets?.length
      ? result.aiSummary.resumeBullets
      : [result.repo.description || `Public repository: ${result.repo.fullName}`];

    updateActiveResume((r) => ({
      ...r,
      projects: [
        ...r.projects,
        {
          id: createId("proj"),
          name: result.repo.fullName.split("/")[1] || result.repo.fullName,
          techStack: result.repo.languages,
          repoUrl: result.repo.url,
          bullets: bullets.map((b) => createTrackedText(b, "manual", "approved")),
          source: "manual",
          status: "approved",
        },
      ],
    }));
    pushToast("Added project to your resume (review details in Editor).", "success");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <GitBranch className="h-6 w-6 text-indigo-600" />
          GitHub & Portfolio Intelligence
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Inspect public GitHub repositories safely (SSRF-guarded, read-only, README prompt-injection fenced). Never executes downloaded code or invents stats.
        </p>
      </div>

      <Card className="p-5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="https://github.com/owner/repository"
          />
          <Button variant="outline" disabled={busy || !repoUrl.trim()} onClick={() => void analyze(false)}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Inspect Metadata
          </Button>
          <Button
            variant="primary"
            disabled={busy || !repoUrl.trim()}
            onClick={() => requireConsent(() => void analyze(true))}
          >
            Draft Summary with AI
          </Button>
        </div>
        <p className="text-xs text-zinc-500 flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          Only https://github.com/owner/repo URLs are permitted. Timeouts and response size limits are enforced server-side.
        </p>
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200">
            {errorMsg}
          </div>
        )}
      </Card>

      {result && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{result.repo.fullName}</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {result.repo.description || "No repository description provided."}
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={addProjectToResume}>
              Add to Resume Projects
            </Button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {result.repo.languages.map((lang) => (
              <Badge key={lang} tone="indigo">{lang}</Badge>
            ))}
            {result.repo.license && <Badge tone="neutral">{result.repo.license}</Badge>}
          </div>

          {result.repo.promptInjectionWarning && (
            <p className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
              Instruction-like text was detected in the README and safely neutralized as untrusted data.
            </p>
          )}

          {result.aiSummary && (
            <div className="space-y-3 border-t border-zinc-200 dark:border-zinc-800 pt-3">
              <div>
                <h3 className="text-sm font-semibold">Suggested Resume Bullets</h3>
                <ul className="list-disc pl-5 text-sm space-y-1 mt-1">
                  {result.aiSummary.resumeBullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold">Portfolio Description</h3>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 mt-1">
                  {result.aiSummary.portfolioDescription}
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold">Project Interview Questions</h3>
                <ul className="list-disc pl-5 text-xs text-zinc-600 dark:text-zinc-400 space-y-1 mt-1">
                  {result.aiSummary.interviewQuestions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <p className="text-[11px] text-zinc-500">{result.repo.disclaimer}</p>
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
