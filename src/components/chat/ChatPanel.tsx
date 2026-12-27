"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Edit3,
  ListChecks,
  Paperclip,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { aiFetch } from "@/store/useSessionStore";
import {
  calculateCompletion,
  createId,
  getKnownFieldsSummary,
} from "@/lib/resume/defaults";
import { applyExtractedItemToResume } from "@/lib/resume/apply-updates";
import { getIncompleteSections } from "@/lib/resume/question-flow";
import type { ChatAIResponse } from "@/lib/schemas/api";
import { getDisplayText } from "@/lib/schemas/resume";
import { Badge, Button, Textarea, cn } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export function ChatPanel({
  onOpenUpload,
  onOpenCareer,
  requireConsent,
}: {
  onOpenUpload: () => void;
  onOpenCareer: () => void;
  requireConsent: (cb: () => void) => void;
}) {
  const activeVersion = useResumeStore((s) => s.getActiveVersion());
  const aiStatus = useResumeStore((s) => s.aiStatus);
  const pendingRewrites = useResumeStore((s) => s.pendingRewrites);
  const addMessage = useResumeStore((s) => s.addMessage);
  const updateMessage = useResumeStore((s) => s.updateMessage);
  const removeMessagesAfter = useResumeStore((s) => s.removeMessagesAfter);
  const updateActiveResume = useResumeStore((s) => s.updateActiveResume);
  const addPendingRewrites = useResumeStore((s) => s.addPendingRewrites);
  const resolvePendingRewrite = useResumeStore((s) => s.resolvePendingRewrite);
  const pushToast = useResumeStore((s) => s.pushToast);

  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [lastFailedInput, setLastFailedInput] = useState<string | null>(null);
  const [editTargetMsgId, setEditTargetMsgId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const completion = calculateCompletion(activeVersion.resume);
  const messages = activeVersion.messages;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, pendingRewrites.length]);

  const stopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const applyChatPayload = (payload: ChatAIResponse) => {
    if (payload.targetRole || payload.experienceLevel) {
      updateActiveResume((r) => ({
        ...r,
        meta: {
          ...r.meta,
          targetRole: payload.targetRole?.trim() || r.meta.targetRole,
          experienceLevel: payload.experienceLevel ?? r.meta.experienceLevel,
        },
      }));
    }

    if (payload.extractedFacts.length > 0) {
      updateActiveResume((r) => {
        let next = r;
        for (const fact of payload.extractedFacts) {
          next = applyExtractedItemToResume(
            next,
            {
              type: fact.fieldType,
              label: fact.label,
              value: fact.originalValue,
              structured: fact.structured as Record<string, unknown> | undefined,
            },
            "chat"
          );
        }
        return next;
      });
      pushToast(
        `Updated ${payload.extractedFacts.length} resume detail(s) from your reply.`,
        "success"
      );
    }

    if (payload.suggestedRewrites.length > 0) {
      addPendingRewrites(
        payload.suggestedRewrites.map((rw) => ({
          id: createId("rw"),
          targetPath: rw.targetPath,
          label: rw.label,
          originalText: rw.originalText,
          improvedText: rw.improvedText,
          reason: rw.reason,
          source: "chat",
          status: "pending",
        }))
      );
    }
  };

  const sendMessage = async (
    text: string,
    action: "chat" | "skip" | "edit_earlier" | "return_incomplete" = "chat"
  ) => {
    const trimmed = text.trim();
    if (!trimmed || streaming) return;

    if (!navigator.onLine) {
      pushToast(en.errors.offline, "warning");
      return;
    }

    if (!aiStatus.configured && aiStatus.checked) {
      addMessage({ role: "user", content: trimmed });
      const nextMissing = getIncompleteSections(activeVersion.resume)[0];
      addMessage({
        role: "assistant",
        content: nextMissing
          ? `${en.errors.missingKey}\n\nNext manual step — you can fill this in the Editor:\n${nextMissing.question}`
          : en.errors.missingKey,
        error: true,
      });
      setInput("");
      return;
    }

    // If user is editing an earlier answer, truncate after it
    if (editTargetMsgId) {
      removeMessagesAfter(editTargetMsgId);
      setEditTargetMsgId(null);
    }

    const userMsgId = addMessage({ role: "user", content: trimmed });
    const assistantMsgId = addMessage({
      role: "assistant",
      content: "",
      sourceUserMessageId: userMsgId,
    });

    setInput("");
    setLastFailedInput(null);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const resume = activeVersion.resume;
    const summary = getKnownFieldsSummary(resume);
    const body = {
      userMessage: trimmed,
      action,
      history: messages
        .filter((m) => (m.role === "user" || m.role === "assistant") && !m.error && m.content)
        .slice(-10)
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      resumeSummary: {
        targetRole: resume.meta.targetRole,
        experienceLevel: resume.meta.experienceLevel,
        knownFields: summary.knownFields,
        missingSections: summary.missingSections,
        counts: summary.counts,
        basics: {
          name: getDisplayText(resume.basics.name) || undefined,
          email: getDisplayText(resume.basics.email) || undefined,
          phone: getDisplayText(resume.basics.phone) || undefined,
          location: getDisplayText(resume.basics.location) || undefined,
          linkedin: getDisplayText(resume.basics.linkedin) || undefined,
          github: getDisplayText(resume.basics.github) || undefined,
          portfolio: getDisplayText(resume.basics.portfolio) || undefined,
          headline: getDisplayText(resume.basics.headline) || undefined,
          summary: getDisplayText(resume.basics.summary) || undefined,
        },
      },
    };

    try {
      const res = await aiFetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => null);
        const msg = errData?.error?.message || en.errors.generic;
        updateMessage(assistantMsgId, { content: msg, error: true });
        setLastFailedInput(trimmed);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let streamedText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const chunk of parts) {
          const lines = chunk.split("\n");
          const eventLine = lines.find((l) => l.startsWith("event:"));
          const dataLine = lines.find((l) => l.startsWith("data:"));
          if (!eventLine || !dataLine) continue;

          const eventName = eventLine.replace("event:", "").trim();
          const dataJson = dataLine.replace("data:", "").trim();
          try {
            const parsed = JSON.parse(dataJson);
            if (eventName === "delta" && typeof parsed.text === "string") {
              streamedText += parsed.text;
              updateMessage(assistantMsgId, { content: streamedText });
            } else if (eventName === "done" && parsed.payload) {
              const payload = parsed.payload as ChatAIResponse;
              updateMessage(assistantMsgId, {
                content: payload.reply,
                suggestedSkills: payload.suggestedSkills,
                followUps: payload.followUps,
                warnings: payload.warnings,
              });
              applyChatPayload(payload);
            } else if (eventName === "error") {
              updateMessage(assistantMsgId, {
                content: parsed.message || en.errors.generic,
                error: true,
              });
              setLastFailedInput(trimmed);
            }
          } catch {
            // Skip malformed SSE frame
          }
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        updateMessage(assistantMsgId, {
          content: "Generation stopped.",
        });
      } else {
        updateMessage(assistantMsgId, {
          content: en.errors.generic,
          error: true,
        });
        setLastFailedInput(trimmed);
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  };

  const triggerSend = (
    text: string,
    action: "chat" | "skip" | "edit_earlier" | "return_incomplete" = "chat"
  ) => {
    requireConsent(() => {
      void sendMessage(text, action);
    });
  };

  const handleConfirmSkill = (skill: string) => {
    updateActiveResume((r) =>
      applyExtractedItemToResume(
        r,
        { type: "skill.technical", label: "Technical Skill", value: skill },
        "chat"
      )
    );
    pushToast(`Added "${skill}" to Technical Skills.`, "success");
  };

  const handleBack = () => {
    const userMsgs = messages.filter((m) => m.role === "user");
    const last = userMsgs[userMsgs.length - 1];
    if (!last) return;
    setInput(last.content);
    setEditTargetMsgId(last.id);
    pushToast("Editing your last answer — press Send to update.", "info");
  };

  const handleIncomplete = () => {
    const incomplete = getIncompleteSections(activeVersion.resume);
    if (incomplete.length === 0) {
      pushToast("All core sections are complete!", "success");
      return;
    }
    triggerSend(
      `Let's return to incomplete sections. Next missing: ${incomplete[0]!.section}`,
      "return_incomplete"
    );
  };

  return (
    <div className="flex h-full flex-col bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden">
      {/* Progress & Quick Actions Bar */}
      <div className="border-b border-zinc-200/80 dark:border-zinc-800 px-3.5 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-300">
            <span>{en.workspace.progress}</span>
            <Badge tone={completion >= 80 ? "emerald" : "indigo"}>{completion}%</Badge>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={onOpenCareer}>
              <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden sm:inline">{en.workspace.careerTools}</span>
            </Button>
          </div>
        </div>
        <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${completion}%` }}
          />
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              "flex flex-col gap-1.5",
              msg.role === "user" ? "items-end" : "items-start"
            )}
          >
            <div
              className={cn(
                "max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap",
                msg.role === "user"
                  ? "bg-indigo-600 text-white rounded-br-md"
                  : msg.error
                    ? "bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-800 rounded-bl-md"
                    : "bg-zinc-100 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 rounded-bl-md"
              )}
            >
              {msg.content || (streaming ? "Thinking…" : "")}
            </div>

            {msg.role === "user" && !streaming && (
              <button
                type="button"
                onClick={() => {
                  setInput(msg.content);
                  setEditTargetMsgId(msg.id);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer px-1"
              >
                <Edit3 className="h-3 w-3" />
                {en.workspace.editAnswer}
              </button>
            )}

            {msg.warnings && msg.warnings.length > 0 && (
              <div className="max-w-[88%] rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-2.5 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                {msg.warnings.map((w, i) => (
                  <p key={i} className="flex items-start gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </p>
                ))}
              </div>
            )}

            {msg.suggestedSkills && msg.suggestedSkills.length > 0 && (
              <div className="max-w-[90%] rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 space-y-2">
                <p className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  {en.review.suggestedSkillsTitle}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {msg.suggestedSkills.map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => handleConfirmSkill(skill)}
                      className="rounded-full border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 cursor-pointer"
                    >
                      + {skill}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-zinc-500">{en.review.suggestedSkillsNote}</p>
              </div>
            )}
          </div>
        ))}

        {/* Pending Rewrite Diff Approval Cards */}
        {pendingRewrites.length > 0 && (
          <div className="space-y-2.5 pt-2">
            <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
              {en.review.pendingRewrites}
            </p>
            {pendingRewrites.map((rw) => (
              <div
                key={rw.id}
                className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/25 p-3.5 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="indigo">{rw.label}</Badge>
                  {rw.reason && <span className="text-zinc-500 text-[11px]">{rw.reason}</span>}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-2">
                    <p className="text-[10px] font-semibold uppercase text-zinc-400 mb-1">
                      {en.review.original}
                    </p>
                    <p className="text-zinc-700 dark:text-zinc-300">{rw.originalText}</p>
                  </div>
                  <div className="rounded-lg bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800 p-2">
                    <p className="text-[10px] font-semibold uppercase text-emerald-700 dark:text-emerald-400 mb-1">
                      {en.review.suggested}
                    </p>
                    <p className="text-zinc-900 dark:text-zinc-100">{rw.improvedText}</p>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => resolvePendingRewrite(rw.id, "reject")}
                  >
                    <X className="h-3.5 w-3.5" />
                    {en.review.keepOriginal}
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => resolvePendingRewrite(rw.id, "approve")}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {en.review.approve}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Quick Conversation Controls + Composer */}
      <div className="border-t border-zinc-200/80 dark:border-zinc-800 p-3 space-y-2 pb-safe bg-zinc-50/60 dark:bg-zinc-950/40">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            disabled={streaming}
            onClick={() => triggerSend("Skip this question and move to another section.", "skip")}
          >
            <SkipForward className="h-3.5 w-3.5" />
            {en.workspace.skip}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={streaming || !messages.some((m) => m.role === "user")}
            onClick={handleBack}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {en.workspace.back}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={streaming}
            onClick={handleIncomplete}
          >
            <ListChecks className="h-3.5 w-3.5" />
            {en.workspace.returnIncomplete}
          </Button>
          {lastFailedInput && !streaming && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => triggerSend(lastFailedInput)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {en.workspace.retry}
            </Button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            triggerSend(input, editTargetMsgId ? "edit_earlier" : "chat");
          }}
          className="flex items-end gap-2"
        >
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onOpenUpload}
            aria-label={en.workspace.upload}
            title="Upload PDF, DOCX, or image"
          >
            <Paperclip className="h-4 w-4" />
          </Button>

          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={en.workspace.composerPlaceholder}
            rows={1}
            className="min-h-11 max-h-32 resize-none py-2.5"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                triggerSend(input, editTargetMsgId ? "edit_earlier" : "chat");
              }
            }}
          />

          {streaming ? (
            <Button
              type="button"
              variant="danger"
              size="icon"
              onClick={stopStreaming}
              aria-label={en.workspace.stop}
            >
              <Square className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              size="icon"
              disabled={!input.trim()}
              aria-label={en.workspace.send}
            >
              <Send className="h-4 w-4" />
            </Button>
          )}
        </form>
      </div>
    </div>
  );
}
