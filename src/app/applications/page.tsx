"use client";

import { useRef, useState } from "react";
import { Briefcase, CheckSquare, FileText, Loader2, Plus, Trash2 } from "lucide-react";
import {
  APPLICATION_STATUSES,
  useJobStore,
  type ApplicationStatus,
} from "@/store/useJobStore";
import { useResumeStore } from "@/store/useResumeStore";
import { aiFetch, useSessionStore } from "@/store/useSessionStore";
import { analyzeResumeAts, extractQualificationsSplit } from "@/lib/ats/scorer";
import { resumeToPlainText } from "@/lib/resume/defaults";
import { ConsentModal } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";

export default function ApplicationsPage() {
  const applications = useJobStore((s) => s.applications);
  const addApplication = useJobStore((s) => s.addApplication);
  const updateApplication = useJobStore((s) => s.updateApplication);
  const toggleChecklistItem = useJobStore((s) => s.toggleChecklistItem);
  const deleteApplication = useJobStore((s) => s.deleteApplication);

  const activeVersion = useResumeStore((s) => s.getActiveVersion());
  const aiConsent = useResumeStore((s) => s.aiConsent);
  const setAiConsent = useResumeStore((s) => s.setAiConsent);
  const pushToast = useResumeStore((s) => s.pushToast);

  const [company, setCompany] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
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

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !roleTitle.trim()) return;
    const id = addApplication({ company, roleTitle, jobUrl, jobDescription });
    if (jobDescription.trim()) {
      const qual = extractQualificationsSplit(jobDescription);
      updateApplication(id, { requirements: [...qual.required, ...qual.preferred].slice(0, 10) });
    }
    setCompany("");
    setRoleTitle("");
    setJobUrl("");
    setJobDescription("");
    pushToast("Added job application to in-memory tracker.", "success");
  };

  const generateCoverLetter = async (appId: string) => {
    const app = applications.find((a) => a.id === appId);
    if (!app) return;
    const resumeText = resumeToPlainText(activeVersion.resume);
    if (resumeText.length < 15) {
      pushToast("Add some resume details first so the cover letter stays truthful.", "warning");
      return;
    }
    setBusyId(appId);
    try {
      const res = await aiFetch("/api/cover-letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: app.company,
          roleTitle: app.roleTitle,
          resumeText,
          jobDescription: app.jobDescription,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data?.error?.message || "Cover letter generation failed.", "error");
        return;
      }
      updateApplication(appId, {
        coverLetter: `Subject: ${data.subjectLine}\n\n${data.body}`,
      });
      pushToast("Generated truthful cover letter draft from your resume facts.", "success");
    } catch {
      pushToast("Could not generate cover letter.", "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Job Application Intelligence</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Track applications, match jobs deterministically, draft truthful cover letters, and manage checklists. Stored strictly in browser memory — never auto-submits or scrapes job boards.
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleAdd} className="space-y-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-indigo-600" />
            Add Opportunity
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company name *"
              required
            />
            <Input
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Role title *"
              required
            />
            <Input
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="Job posting URL (optional)"
            />
          </div>
          <Textarea
            rows={3}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste job description (optional — extracts requirements and calculates match score locally)."
          />
          <Button type="submit" variant="primary">
            <Plus className="h-4 w-4" />
            Save to Session Tracker
          </Button>
        </form>
      </Card>

      {applications.length === 0 ? (
        <Card className="p-8 text-center text-sm text-zinc-500">
          No tracked applications yet. Add a role above to compute its ATS match score, checklist, and cover letter draft.
        </Card>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => {
            const match = app.jobDescription.trim().length >= 20
              ? analyzeResumeAts(activeVersion.resume, app.jobDescription)
              : null;

            return (
              <Card key={app.id} className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold">{app.roleTitle}</h3>
                      <Badge tone="indigo">{app.company}</Badge>
                      {match && (
                        <Badge tone={match.totalScore >= 70 ? "emerald" : "amber"}>
                          Est. Match: {match.totalScore}/100
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Status for ${app.company}`}
                      value={app.status}
                      onChange={(e) =>
                        updateApplication(app.id, { status: e.target.value as ApplicationStatus })
                      }
                      className="min-h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 text-xs font-medium"
                    >
                      {APPLICATION_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${app.company}`}
                      onClick={() => deleteApplication(app.id)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </div>

                {app.requirements.length > 0 && (
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-zinc-700 dark:text-zinc-300">Extracted Requirements:</p>
                    <ul className="list-disc pl-5 text-zinc-600 dark:text-zinc-400 space-y-0.5">
                      {app.requirements.slice(0, 5).map((req, i) => (
                        <li key={i}>{req}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-500">Company Notes</label>
                    <Textarea
                      rows={2}
                      value={app.companyNotes}
                      onChange={(e) => updateApplication(app.id, { companyNotes: e.target.value })}
                      placeholder="Products, culture, interview contacts…"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-500">Job / Interview Notes</label>
                    <Textarea
                      rows={2}
                      value={app.jobNotes}
                      onChange={(e) => updateApplication(app.id, { jobNotes: e.target.value })}
                      placeholder="Dates, next steps, follow-up reminders…"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5 text-indigo-600" />
                    Preparation Checklist
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {app.checklist.map((item) => (
                      <label
                        key={item.id}
                        className="flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() => toggleChecklistItem(app.id, item.id)}
                          className="accent-indigo-600"
                        />
                        <span className={item.done ? "line-through text-zinc-400" : ""}>
                          {item.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-zinc-200 dark:border-zinc-800 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-indigo-600" />
                      Cover Letter Draft
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === app.id}
                      onClick={() => requireConsent(() => void generateCoverLetter(app.id))}
                    >
                      {busyId === app.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Draft with AI
                    </Button>
                  </div>
                  <Textarea
                    rows={4}
                    value={app.coverLetter}
                    onChange={(e) => updateApplication(app.id, { coverLetter: e.target.value })}
                    placeholder="Write manually or generate a factual draft from your resume…"
                  />
                </div>
              </Card>
            );
          })}
        </div>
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
