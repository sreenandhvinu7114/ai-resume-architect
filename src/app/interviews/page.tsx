"use client";

import { useRef, useState } from "react";
import { Loader2, Mic, Sparkles } from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { aiFetch, useSessionStore } from "@/store/useSessionStore";
import {
  evaluateInterviewAnswerLocally,
  type StarEvaluation,
} from "@/lib/interview/rubric";
import { resumeToPlainText } from "@/lib/resume/defaults";
import { ConsentModal } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";

const DEFAULT_QUESTIONS = [
  "Tell me about a challenging project you worked on and how you solved the key technical problem.",
  "Why are you interested in this role, and which of your real skills fit it best?",
  "Describe a time you received critical feedback or encountered a bug under pressure. What did you do?",
];

export default function InterviewsPage() {
  const activeVersion = useResumeStore((s) => s.getActiveVersion());
  const aiConsent = useResumeStore((s) => s.aiConsent);
  const setAiConsent = useResumeStore((s) => s.setAiConsent);
  const pushToast = useResumeStore((s) => s.pushToast);

  const [category, setCategory] = useState<"technical" | "hr" | "behavioural" | "role" | "resume" | "project">("behavioural");
  const [company, setCompany] = useState("");
  const [questions, setQuestions] = useState<Array<{ question: string; tip?: string; outline?: string }>>(
    DEFAULT_QUESTIONS.map((q) => ({ question: q }))
  );
  const [activeQuestion, setActiveQuestion] = useState(DEFAULT_QUESTIONS[0]!);
  const [answer, setAnswer] = useState("");
  const [localEval, setLocalEval] = useState<StarEvaluation | null>(null);
  const [busy, setBusy] = useState<"gen" | "eval" | null>(null);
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

  const runGenerate = async () => {
    const resumeText = resumeToPlainText(activeVersion.resume);
    if (resumeText.length < 15) {
      pushToast("Add some resume details first to generate tailored questions.", "warning");
      return;
    }
    setBusy("gen");
    try {
      const res = await aiFetch("/api/interviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "generate",
          category,
          company: company || undefined,
          targetRole: activeVersion.resume.meta.targetRole,
          resumeText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data?.error?.message || "Could not generate questions.", "error");
        return;
      }
      const list = (data.questions ?? []).map((q: { question: string; tip?: string; modelAnswerOutline?: string }) => ({
        question: q.question,
        tip: q.tip,
        outline: q.modelAnswerOutline,
      }));
      if (list.length > 0) {
        setQuestions(list);
        setActiveQuestion(list[0].question);
        pushToast(`Generated ${list.length} grounded interview questions.`, "success");
      }
    } catch {
      pushToast("Network error generating questions.", "error");
    } finally {
      setBusy(null);
    }
  };

  const runLocalEval = () => {
    if (!answer.trim()) {
      pushToast("Write a draft answer first.", "warning");
      return;
    }
    setLocalEval(evaluateInterviewAnswerLocally(activeQuestion, answer));
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Mic className="h-6 w-6 text-indigo-600" />
          Interview Intelligence
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Practice technical, HR, behavioural, resume-based, and project-based questions with STAR-method rubric feedback. All feedback is advisory and does not represent employer hiring decisions.
        </p>
      </div>

      <Card className="p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            aria-label="Interview category"
            value={category}
            onChange={(e) => setCategory(e.target.value as typeof category)}
            className="min-h-11 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 text-sm"
          >
            <option value="behavioural">Behavioural</option>
            <option value="technical">Technical</option>
            <option value="hr">HR / Screening</option>
            <option value="role">Role-Specific</option>
            <option value="resume">Resume-Based</option>
            <option value="project">Project-Based</option>
          </select>
          <Input
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Target company (optional)"
          />
          <Button
            variant="primary"
            disabled={busy !== null}
            onClick={() => requireConsent(() => void runGenerate())}
          >
            {busy === "gen" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Generate AI Questions
          </Button>
        </div>

        <div className="space-y-2">
          {questions.map((q, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setActiveQuestion(q.question);
                setLocalEval(null);
              }}
              className={`w-full text-left rounded-xl border p-3 text-sm transition-colors cursor-pointer ${
                activeQuestion === q.question
                  ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40"
                  : "border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
              }`}
            >
              <p className="font-medium">{q.question}</p>
              {q.tip && <p className="text-xs text-zinc-500 mt-1">Tip: {q.tip}</p>}
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <div>
          <Badge tone="indigo">Active Prompt</Badge>
          <p className="text-base font-medium mt-2">{activeQuestion}</p>
        </div>
        <Textarea
          rows={5}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Practice your answer using Situation, Task, Action, and real Result…"
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={runLocalEval}>
            Evaluate Locally (STAR Rubric)
          </Button>
        </div>

        {localEval && (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-sm">
                Advisory Rubric Score: <span className="text-indigo-600">{localEval.overallScore}/100</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(["situation", "task", "action", "result"] as const).map((k) => (
                  <Badge key={k} tone={localEval.starDetected[k] ? "emerald" : "amber"}>
                    {k.toUpperCase()}: {localEval.starDetected[k] ? "Present" : "Add"}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {Object.entries(localEval.dimensions).map(([dim, val]) => (
                <div key={dim} className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2 flex justify-between">
                  <span className="capitalize text-zinc-600 dark:text-zinc-400">{dim}</span>
                  <span className="font-semibold tabular-nums">{val}/10</span>
                </div>
              ))}
            </div>

            <ul className="list-disc pl-5 text-xs space-y-1 text-zinc-700 dark:text-zinc-300">
              {localEval.advisoryFeedback.map((fb, i) => (
                <li key={i}>{fb}</li>
              ))}
            </ul>
            <p className="text-[11px] text-zinc-500">{localEval.disclaimer}</p>
          </div>
        )}
      </Card>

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
