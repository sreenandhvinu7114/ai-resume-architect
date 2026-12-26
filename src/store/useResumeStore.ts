"use client";

import { create } from "zustand";
import type {
  AtsResult,
  ChatMessage,
  ExtractedItem,
  PendingRewrite,
  Resume,
  ResumeVersion,
  TemplateId,
} from "@/lib/schemas/resume";
import {
  createEmptyVersion,
  createId,
  createTrackedText,
  createWelcomeMessage,
  resumeHasAnyData,
} from "@/lib/resume/defaults";
import { applyExtractedItemToResume } from "@/lib/resume/apply-updates";
import { getTemplateConfig } from "@/lib/templates/config";

export type ThemePreference = "light" | "dark" | "system";

interface AIStatusState {
  checked: boolean;
  configured: boolean;
  provider: string;
  model: string;
}

interface ResumeStoreState {
  // Strictly IN-MEMORY ONLY — NO persist middleware, NO cookies, NO IndexedDB
  versions: ResumeVersion[];
  activeVersionId: string;
  pendingExtractedItems: ExtractedItem[];
  pendingRewrites: PendingRewrite[];
  aiConsent: "unset" | "accepted" | "declined";
  aiStatus: AIStatusState;
  toasts: Array<{ id: string; message: string; tone: "info" | "success" | "warning" | "error" }>;
  // Non-personal preferences only (persisted via small helper)
  theme: ThemePreference;
  language: string;

  // Derived helper
  getActiveVersion: () => ResumeVersion;
  hasUnsavedSessionData: () => boolean;

  // Preferences & Consent
  setTheme: (theme: ThemePreference) => void;
  setLanguage: (lang: string) => void;
  setAiConsent: (consent: "accepted" | "declined") => void;
  setAiStatus: (status: AIStatusState) => void;

  // Notifications
  pushToast: (message: string, tone?: "info" | "success" | "warning" | "error") => void;
  dismissToast: (id: string) => void;

  // Version management
  createVersion: (name?: string, baseResume?: Resume) => string;
  duplicateVersion: (id: string) => void;
  renameVersion: (id: string, name: string) => void;
  deleteVersion: (id: string) => void;
  setActiveVersion: (id: string) => void;
  importBackupVersions: (versions: ResumeVersion[], activeVersionId: string) => void;

  // Resume mutations
  updateActiveResume: (updater: (resume: Resume) => Resume) => void;
  setTemplate: (templateId: TemplateId) => void;
  setJobDescription: (jd: string) => void;
  setAtsResult: (result: AtsResult | undefined) => void;

  // Chat mutations
  addMessage: (msg: Omit<ChatMessage, "id" | "createdAt"> & { id?: string }) => string;
  updateMessage: (id: string, patch: Partial<ChatMessage>) => void;
  removeMessagesAfter: (id: string) => void;
  resetChatForActive: () => void;

  // Upload review queue
  setPendingExtractedItems: (items: ExtractedItem[]) => void;
  updateExtractedItem: (id: string, patch: Partial<ExtractedItem>) => void;
  applyAcceptedExtractedItems: () => number;
  clearPendingExtractedItems: () => void;

  // Pending AI rewrite suggestions
  addPendingRewrites: (rewrites: PendingRewrite[]) => void;
  resolvePendingRewrite: (id: string, action: "approve" | "keep_original" | "reject") => void;

  // Full session reset
  clearAllData: () => void;
}

const initialVersion = createEmptyVersion("Resume v1");

export const useResumeStore = create<ResumeStoreState>()((set, get) => ({
  versions: [initialVersion],
  activeVersionId: initialVersion.id,
  pendingExtractedItems: [],
  pendingRewrites: [],
  aiConsent: "unset",
  aiStatus: { checked: false, configured: false, provider: "gemini", model: "" },
  toasts: [],
  theme: "system",
  language: "en",

  getActiveVersion: () => {
    const state = get();
    return state.versions.find((v) => v.id === state.activeVersionId) ?? state.versions[0]!;
  },

  hasUnsavedSessionData: () => {
    const state = get();
    if (state.versions.length > 1) return true;
    const v = state.getActiveVersion();
    if (!v) return false;
    return resumeHasAnyData(v.resume) || v.messages.length > 1 || v.jobDescription.trim().length > 0;
  },

  setTheme: (theme) => {
    set({ theme });
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("ara_theme", theme);
      } catch {
        // Ignore storage errors
      }
    }
  },

  setLanguage: (language) => {
    set({ language });
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("ara_lang", language);
      } catch {
        // Ignore storage errors
      }
    }
  },

  setAiConsent: (aiConsent) => set({ aiConsent }),
  setAiStatus: (aiStatus) => set({ aiStatus }),

  pushToast: (message, tone = "info") => {
    const id = createId("toast");
    set((s) => ({ toasts: [...s.toasts.slice(-4), { id, message, tone }] }));
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, 4500);
    }
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  createVersion: (name, baseResume) => {
    const state = get();
    const nextNum = state.versions.length + 1;
    const version = createEmptyVersion(name || `Resume v${nextNum}`);
    if (baseResume) {
      version.resume = structuredClone(baseResume);
    }
    set({
      versions: [...state.versions, version],
      activeVersionId: version.id,
    });
    return version.id;
  },

  duplicateVersion: (id) => {
    const state = get();
    const source = state.versions.find((v) => v.id === id);
    if (!source) return;
    const now = new Date().toISOString();
    const copy: ResumeVersion = {
      ...structuredClone(source),
      id: createId("ver"),
      name: `${source.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    set({
      versions: [...state.versions, copy],
      activeVersionId: copy.id,
    });
  },

  renameVersion: (id, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    set((s) => ({
      versions: s.versions.map((v) =>
        v.id === id ? { ...v, name: trimmed, updatedAt: new Date().toISOString() } : v
      ),
    }));
  },

  deleteVersion: (id) => {
    set((s) => {
      if (s.versions.length <= 1) {
        const fresh = createEmptyVersion("Resume v1");
        return { versions: [fresh], activeVersionId: fresh.id };
      }
      const remaining = s.versions.filter((v) => v.id !== id);
      const nextActive =
        s.activeVersionId === id ? remaining[0]!.id : s.activeVersionId;
      return { versions: remaining, activeVersionId: nextActive };
    });
  },

  setActiveVersion: (id) => {
    set((s) =>
      s.versions.some((v) => v.id === id) ? { activeVersionId: id } : s
    );
  },

  importBackupVersions: (versions, activeVersionId) => {
    const safeActive = versions.some((v) => v.id === activeVersionId)
      ? activeVersionId
      : versions[0]!.id;
    set({
      versions: structuredClone(versions),
      activeVersionId: safeActive,
      pendingExtractedItems: [],
      pendingRewrites: [],
    });
  },

  updateActiveResume: (updater) => {
    set((s) => ({
      versions: s.versions.map((v) =>
        v.id === s.activeVersionId
          ? {
              ...v,
              resume: updater(v.resume),
              updatedAt: new Date().toISOString(),
            }
          : v
      ),
    }));
  },

  setTemplate: (templateId) => {
    const cfg = getTemplateConfig(templateId);
    get().updateActiveResume((r) => ({
      ...r,
      meta: {
        ...r.meta,
        templateId,
        sectionOrder: [...cfg.defaultSectionOrder],
        accentColorOverride: undefined,
      },
    }));
  },

  setJobDescription: (jd) => {
    set((s) => ({
      versions: s.versions.map((v) =>
        v.id === s.activeVersionId
          ? { ...v, jobDescription: jd, updatedAt: new Date().toISOString() }
          : v
      ),
    }));
  },

  setAtsResult: (result) => {
    set((s) => ({
      versions: s.versions.map((v) =>
        v.id === s.activeVersionId
          ? { ...v, latestAtsResult: result, updatedAt: new Date().toISOString() }
          : v
      ),
    }));
  },

  addMessage: (msg) => {
    const id = msg.id ?? createId("msg");
    const full: ChatMessage = {
      ...msg,
      id,
      createdAt: new Date().toISOString(),
    };
    set((s) => ({
      versions: s.versions.map((v) =>
        v.id === s.activeVersionId
          ? { ...v, messages: [...v.messages, full], updatedAt: new Date().toISOString() }
          : v
      ),
    }));
    return id;
  },

  updateMessage: (id, patch) => {
    set((s) => ({
      versions: s.versions.map((v) =>
        v.id === s.activeVersionId
          ? {
              ...v,
              messages: v.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)),
            }
          : v
      ),
    }));
  },

  removeMessagesAfter: (id) => {
    set((s) => ({
      versions: s.versions.map((v) => {
        if (v.id !== s.activeVersionId) return v;
        const idx = v.messages.findIndex((m) => m.id === id);
        if (idx === -1) return v;
        return { ...v, messages: v.messages.slice(0, idx + 1) };
      }),
    }));
  },

  resetChatForActive: () => {
    set((s) => ({
      versions: s.versions.map((v) =>
        v.id === s.activeVersionId
          ? { ...v, messages: [createWelcomeMessage()] }
          : v
      ),
    }));
  },

  setPendingExtractedItems: (items) => set({ pendingExtractedItems: items }),

  updateExtractedItem: (id, patch) => {
    set((s) => ({
      pendingExtractedItems: s.pendingExtractedItems.map((it) =>
        it.id === id ? { ...it, ...patch } : it
      ),
    }));
  },

  applyAcceptedExtractedItems: () => {
    const accepted = get().pendingExtractedItems.filter((i) => i.decision === "accepted");
    if (accepted.length === 0) {
      set({ pendingExtractedItems: [] });
      return 0;
    }
    get().updateActiveResume((resume) => {
      let next = resume;
      for (const item of accepted) {
        next = applyExtractedItemToResume(
          next,
          {
            type: item.type,
            label: item.label,
            value: item.value,
            structured: item.structured,
            sourceFile: item.sourceFile,
            confidence: item.confidence,
          },
          "upload"
        );
      }
      return next;
    });
    set({ pendingExtractedItems: [] });
    return accepted.length;
  },

  clearPendingExtractedItems: () => set({ pendingExtractedItems: [] }),

  addPendingRewrites: (rewrites) => {
    if (rewrites.length === 0) return;
    set((s) => ({ pendingRewrites: [...s.pendingRewrites, ...rewrites] }));
  },

  resolvePendingRewrite: (id, action) => {
    const rw = get().pendingRewrites.find((r) => r.id === id);
    if (!rw) return;

    if (action === "approve") {
      get().updateActiveResume((resume) => {
        if (rw.targetPath === "basics.summary") {
          const existing = resume.basics.summary;
          return {
            ...resume,
            basics: {
              ...resume.basics,
              summary: existing
                ? {
                    ...existing,
                    improvedText: rw.improvedText,
                    activeText: "improved",
                    status: "approved",
                  }
                : createTrackedText(rw.originalText, rw.source, "approved", {
                    improvedText: rw.improvedText,
                    activeText: "improved",
                  }),
            },
          };
        }
        if (rw.targetPath === "basics.headline") {
          const existing = resume.basics.headline;
          return {
            ...resume,
            basics: {
              ...resume.basics,
              headline: existing
                ? {
                    ...existing,
                    improvedText: rw.improvedText,
                    activeText: "improved",
                    status: "approved",
                  }
                : createTrackedText(rw.originalText, rw.source, "approved", {
                    improvedText: rw.improvedText,
                    activeText: "improved",
                  }),
            },
          };
        }

        // Update matching bullet in experience / internships / projects if text matches
        const patchBullets = (list: Resume["experience"]) =>
          list.map((entry) => ({
            ...entry,
            bullets: entry.bullets.map((bl) =>
              bl.id === rw.bulletId ||
              bl.originalText.trim() === rw.originalText.trim()
                ? {
                    ...bl,
                    improvedText: rw.improvedText,
                    activeText: "improved" as const,
                    status: "approved" as const,
                  }
                : bl
            ),
          }));

        return {
          ...resume,
          experience: patchBullets(resume.experience),
          internships: patchBullets(resume.internships),
          projects: resume.projects.map((p) => ({
            ...p,
            bullets: p.bullets.map((bl) =>
              bl.id === rw.bulletId ||
              bl.originalText.trim() === rw.originalText.trim()
                ? {
                    ...bl,
                    improvedText: rw.improvedText,
                    activeText: "improved" as const,
                    status: "approved" as const,
                  }
                : bl
            ),
          })),
        };
      });
    }

    set((s) => ({
      pendingRewrites: s.pendingRewrites.filter((r) => r.id !== id),
    }));
  },

  clearAllData: () => {
    const fresh = createEmptyVersion("Resume v1");
    set({
      versions: [fresh],
      activeVersionId: fresh.id,
      pendingExtractedItems: [],
      pendingRewrites: [],
      aiConsent: "unset",
      toasts: [],
    });
  },
}));
