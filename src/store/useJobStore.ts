"use client";

import { create } from "zustand";
import { createId } from "@/lib/resume/defaults";

export type ApplicationStatus =
  | "Saved"
  | "Interested"
  | "Applied"
  | "Shortlisted"
  | "Interview"
  | "Offer"
  | "Rejected"
  | "Withdrawn";

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  "Saved",
  "Interested",
  "Applied",
  "Shortlisted",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
];

export interface JobApplication {
  id: string;
  company: string;
  roleTitle: string;
  jobUrl?: string;
  status: ApplicationStatus;
  interviewStatus?: string;
  companyNotes: string;
  jobNotes: string;
  jobDescription: string;
  coverLetter: string;
  requirements: string[];
  checklist: Array<{ id: string; label: string; done: boolean }>;
  updatedAt: string;
}

interface JobStoreState {
  // Strictly IN-MEMORY ONLY — no database, no localStorage, no cloud backup
  applications: JobApplication[];
  addApplication: (input: {
    company: string;
    roleTitle: string;
    jobDescription?: string;
    jobUrl?: string;
    status?: ApplicationStatus;
  }) => string;
  updateApplication: (id: string, patch: Partial<JobApplication>) => void;
  toggleChecklistItem: (appId: string, itemId: string) => void;
  deleteApplication: (id: string) => void;
  clearAllApplications: () => void;
}

const DEFAULT_CHECKLIST = () => [
  { id: createId("chk"), label: "Review job description keywords & gaps", done: false },
  { id: createId("chk"), label: "Tailor resume into a dedicated version", done: false },
  { id: createId("chk"), label: "Prepare truthful cover letter draft", done: false },
  { id: createId("chk"), label: "Check PDF/DOCX formatting before submitting", done: false },
  { id: createId("chk"), label: "Practice 3–5 resume-based interview questions", done: false },
];

export const useJobStore = create<JobStoreState>()((set) => ({
  applications: [],

  addApplication: ({ company, roleTitle, jobDescription = "", jobUrl, status = "Saved" }) => {
    const id = createId("job");
    const app: JobApplication = {
      id,
      company: company.trim() || "Target Company",
      roleTitle: roleTitle.trim() || "Target Role",
      jobUrl: jobUrl?.trim() || undefined,
      status,
      companyNotes: "",
      jobNotes: "",
      jobDescription,
      coverLetter: "",
      requirements: [],
      checklist: DEFAULT_CHECKLIST(),
      updatedAt: new Date().toISOString(),
    };
    set((s) => ({ applications: [app, ...s.applications] }));
    return id;
  },

  updateApplication: (id, patch) =>
    set((s) => ({
      applications: s.applications.map((a) =>
        a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a
      ),
    })),

  toggleChecklistItem: (appId, itemId) =>
    set((s) => ({
      applications: s.applications.map((a) =>
        a.id === appId
          ? {
              ...a,
              checklist: a.checklist.map((c) =>
                c.id === itemId ? { ...c, done: !c.done } : c
              ),
              updatedAt: new Date().toISOString(),
            }
          : a
      ),
    })),

  deleteApplication: (id) =>
    set((s) => ({ applications: s.applications.filter((a) => a.id !== id) })),

  clearAllApplications: () => set({ applications: [] }),
}));
