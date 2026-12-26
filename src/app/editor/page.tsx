"use client";

import React, { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { createId, createTrackedText } from "@/lib/resume/defaults";
import {
  getDisplayText,
  type ExperienceLevel,
  type Resume,
  type SectionKey,
} from "@/lib/schemas/resume";
import { ExportMenu } from "@/components/export/ExportMenu";
import { ResumePreview } from "@/components/resume/ResumePreview";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

function moveItem<T>(arr: T[], idx: number, dir: -1 | 1): T[] {
  const next = idx + dir;
  if (next < 0 || next >= arr.length) return arr;
  const copy = [...arr];
  const temp = copy[idx]!;
  copy[idx] = copy[next]!;
  copy[next] = temp;
  return copy;
}

export default function EditorPage() {
  const activeVersion = useResumeStore((s) => s.getActiveVersion());
  const update = useResumeStore((s) => s.updateActiveResume);
  const resume = activeVersion.resume;

  const [newTechSkill, setNewTechSkill] = useState("");
  const [newProgLang, setNewProgLang] = useState("");
  const [newSoftSkill, setNewSoftSkill] = useState("");

  const setBasic = (key: keyof Resume["basics"], value: string) => {
    update((r) => ({
      ...r,
      basics: {
        ...r.basics,
        [key]: r.basics[key]
          ? { ...r.basics[key]!, originalText: value, activeText: "original", status: "approved" }
          : createTrackedText(value, "manual", "approved"),
      },
    }));
  };

  const addSkill = (bucket: keyof Resume["skills"], raw: string, reset: () => void) => {
    const items = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!items.length) return;
    update((r) => ({
      ...r,
      skills: {
        ...r.skills,
        [bucket]: [
          ...r.skills[bucket],
          ...items.map((t) => createTrackedText(t, "manual", "approved")),
        ],
      },
    }));
    reset();
  };

  const removeSkill = (bucket: keyof Resume["skills"], id: string) => {
    update((r) => ({
      ...r,
      skills: {
        ...r.skills,
        [bucket]: r.skills[bucket].filter((s) => s.id !== id),
      },
    }));
  };

  const moveSection = (key: SectionKey, dir: -1 | 1) => {
    update((r) => {
      const idx = r.meta.sectionOrder.indexOf(key);
      if (idx === -1) return r;
      return { ...r, meta: { ...r.meta, sectionOrder: moveItem(r.meta.sectionOrder, idx, dir) } };
    });
  };

  return (
    <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 py-6 space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{en.editor.title}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{en.editor.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
            {([1, 2] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => update((r) => ({ ...r, meta: { ...r.meta, pageTarget: p } }))}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  resume.meta.pageTarget === p
                    ? "bg-indigo-600 text-white"
                    : "text-zinc-600 dark:text-zinc-400"
                }`}
              >
                {p === 1 ? en.editor.onePage : en.editor.twoPages}
              </button>
            ))}
          </div>
          <ExportMenu compact />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="no-print xl:col-span-6 space-y-5">
          {/* Target & Personal Details */}
          <Card className="p-5 space-y-4">
            <h2 className="text-base font-semibold">{en.sections.basics}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400">
                  Target Role
                </label>
                <Input
                  value={resume.meta.targetRole}
                  onChange={(e) =>
                    update((r) => ({ ...r, meta: { ...r.meta, targetRole: e.target.value } }))
                  }
                  placeholder="e.g. Junior Software Engineer"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400">
                  Experience Level
                </label>
                <select
                  value={resume.meta.experienceLevel ?? ""}
                  onChange={(e) =>
                    update((r) => ({
                      ...r,
                      meta: {
                        ...r.meta,
                        experienceLevel: (e.target.value || undefined) as ExperienceLevel | undefined,
                      },
                    }))
                  }
                  className="w-full min-h-11 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 text-sm"
                >
                  <option value="">Select level…</option>
                  <option value="student">Student</option>
                  <option value="fresher">Fresher</option>
                  <option value="experienced">Experienced</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400">
                  Full Name *
                </label>
                <Input
                  value={getDisplayText(resume.basics.name)}
                  onChange={(e) => setBasic("name", e.target.value)}
                  placeholder="Your full name"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400">
                  Headline
                </label>
                <Input
                  value={getDisplayText(resume.basics.headline)}
                  onChange={(e) => setBasic("headline", e.target.value)}
                  placeholder="e.g. BSc CS Student · Full-Stack Developer"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400">
                  Email *
                </label>
                <Input
                  type="email"
                  value={getDisplayText(resume.basics.email)}
                  onChange={(e) => setBasic("email", e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400">
                  Phone *
                </label>
                <Input
                  value={getDisplayText(resume.basics.phone)}
                  onChange={(e) => setBasic("phone", e.target.value)}
                  placeholder="+91 90000 00000"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400">
                  Location
                </label>
                <Input
                  value={getDisplayText(resume.basics.location)}
                  onChange={(e) => setBasic("location", e.target.value)}
                  placeholder="City, Country"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400">
                  LinkedIn URL
                </label>
                <Input
                  value={getDisplayText(resume.basics.linkedin)}
                  onChange={(e) => setBasic("linkedin", e.target.value)}
                  placeholder="linkedin.com/in/your-handle"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400">
                  GitHub URL
                </label>
                <Input
                  value={getDisplayText(resume.basics.github)}
                  onChange={(e) => setBasic("github", e.target.value)}
                  placeholder="github.com/your-handle"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400">
                  Portfolio URL
                </label>
                <Input
                  value={getDisplayText(resume.basics.portfolio)}
                  onChange={(e) => setBasic("portfolio", e.target.value)}
                  placeholder="https://yoursite.example"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {en.sections.summary}
                </label>
                {resume.basics.summary?.improvedText && (
                  <button
                    type="button"
                    onClick={() =>
                      update((r) => {
                        const s = r.basics.summary!;
                        return {
                          ...r,
                          basics: {
                            ...r.basics,
                            summary: {
                              ...s,
                              activeText: s.activeText === "improved" ? "original" : "improved",
                            },
                          },
                        };
                      })
                    }
                    className="text-xs text-indigo-600 hover:underline cursor-pointer"
                  >
                    {resume.basics.summary.activeText === "improved"
                      ? en.editor.revertOriginal
                      : en.editor.useImproved}
                  </button>
                )}
              </div>
              <Textarea
                rows={3}
                value={getDisplayText(resume.basics.summary)}
                onChange={(e) => setBasic("summary", e.target.value)}
                placeholder="Brief 2–3 line truthful summary of your focus, strengths, and real goals."
              />
            </div>
          </Card>

          {/* Education */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{en.sections.education}</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  update((r) => ({
                    ...r,
                    education: [
                      ...r.education,
                      {
                        id: createId("edu"),
                        institution: "",
                        course: "",
                        source: "manual",
                        status: "approved",
                      },
                    ],
                  }))
                }
              >
                <Plus className="h-3.5 w-3.5" />
                {en.editor.addEntry}
              </Button>
            </div>
            {resume.education.map((edu, idx) => (
              <div
                key={edu.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="neutral">{edu.source}</Badge>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={en.editor.moveUp}
                      onClick={() =>
                        update((r) => ({ ...r, education: moveItem(r.education, idx, -1) }))
                      }
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={en.editor.moveDown}
                      onClick={() =>
                        update((r) => ({ ...r, education: moveItem(r.education, idx, 1) }))
                      }
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={en.editor.removeEntry}
                      className="text-rose-600"
                      onClick={() =>
                        update((r) => ({
                          ...r,
                          education: r.education.filter((x) => x.id !== edu.id),
                        }))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    value={edu.course}
                    placeholder="Degree / Course"
                    onChange={(e) =>
                      update((r) => ({
                        ...r,
                        education: r.education.map((x) =>
                          x.id === edu.id ? { ...x, course: e.target.value } : x
                        ),
                      }))
                    }
                  />
                  <Input
                    value={edu.institution}
                    placeholder="Institution / College"
                    onChange={(e) =>
                      update((r) => ({
                        ...r,
                        education: r.education.map((x) =>
                          x.id === edu.id ? { ...x, institution: e.target.value } : x
                        ),
                      }))
                    }
                  />
                  <Input
                    value={edu.startDate ?? ""}
                    placeholder="Start Date (e.g. 2025)"
                    onChange={(e) =>
                      update((r) => ({
                        ...r,
                        education: r.education.map((x) =>
                          x.id === edu.id ? { ...x, startDate: e.target.value } : x
                        ),
                      }))
                    }
                  />
                  <Input
                    value={edu.endDate ?? ""}
                    placeholder="End Date (e.g. 2029)"
                    onChange={(e) =>
                      update((r) => ({
                        ...r,
                        education: r.education.map((x) =>
                          x.id === edu.id ? { ...x, endDate: e.target.value } : x
                        ),
                      }))
                    }
                  />
                  <Input
                    value={edu.grade ?? ""}
                    placeholder="CGPA or Percentage"
                    onChange={(e) =>
                      update((r) => ({
                        ...r,
                        education: r.education.map((x) =>
                          x.id === edu.id ? { ...x, grade: e.target.value } : x
                        ),
                      }))
                    }
                  />
                  <Input
                    value={edu.location ?? ""}
                    placeholder="Location (optional)"
                    onChange={(e) =>
                      update((r) => ({
                        ...r,
                        education: r.education.map((x) =>
                          x.id === edu.id ? { ...x, location: e.target.value } : x
                        ),
                      }))
                    }
                  />
                </div>
              </div>
            ))}
          </Card>

          {/* Skills */}
          <Card className="p-5 space-y-4">
            <h2 className="text-base font-semibold">{en.sections.skills}</h2>
            {(
              [
                { key: "programmingLanguages", label: "Programming Languages", val: newProgLang, set: setNewProgLang },
                { key: "technical", label: "Technical Skills", val: newTechSkill, set: setNewTechSkill },
                { key: "soft", label: "Soft Skills", val: newSoftSkill, set: setNewSoftSkill },
              ] as const
            ).map(({ key, label, val, set }) => (
              <div key={key} className="space-y-2">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {label}
                </label>
                <div className="flex gap-2">
                  <Input
                    value={val}
                    onChange={(e) => set(e.target.value)}
                    placeholder="Add comma-separated skills…"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addSkill(key, val, () => set(""));
                      }
                    }}
                  />
                  <Button
                    variant="outline"
                    onClick={() => addSkill(key, val, () => set(""))}
                  >
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {resume.skills[key].map((skill) => (
                    <span
                      key={skill.id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 px-3 py-1 text-xs"
                    >
                      {getDisplayText(skill)}
                      <button
                        type="button"
                        aria-label={`Remove ${getDisplayText(skill)}`}
                        onClick={() => removeSkill(key, skill.id)}
                        className="text-zinc-500 hover:text-rose-600 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </Card>

          {/* Experience & Internships */}
          {(["experience", "internships"] as const).map((expKey) => (
            <Card key={expKey} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">{en.sections[expKey]}</h2>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    update((r) => ({
                      ...r,
                      [expKey]: [
                        ...r[expKey],
                        {
                          id: createId(expKey.slice(0, 3)),
                          company: "",
                          role: "",
                          bullets: [createTrackedText("", "manual", "approved")],
                          source: "manual",
                          status: "approved",
                        },
                      ],
                    }))
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  {en.editor.addEntry}
                </Button>
              </div>
              {resume[expKey].map((entry, idx) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <Badge tone="neutral">{entry.source}</Badge>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          update((r) => ({ ...r, [expKey]: moveItem(r[expKey], idx, -1) }))
                        }
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          update((r) => ({ ...r, [expKey]: moveItem(r[expKey], idx, 1) }))
                        }
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600"
                        onClick={() =>
                          update((r) => ({
                            ...r,
                            [expKey]: r[expKey].filter((x) => x.id !== entry.id),
                          }))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      value={entry.role}
                      placeholder="Role / Title"
                      onChange={(e) =>
                        update((r) => ({
                          ...r,
                          [expKey]: r[expKey].map((x) =>
                            x.id === entry.id ? { ...x, role: e.target.value } : x
                          ),
                        }))
                      }
                    />
                    <Input
                      value={entry.company}
                      placeholder="Company / Organization"
                      onChange={(e) =>
                        update((r) => ({
                          ...r,
                          [expKey]: r[expKey].map((x) =>
                            x.id === entry.id ? { ...x, company: e.target.value } : x
                          ),
                        }))
                      }
                    />
                    <Input
                      value={entry.startDate ?? ""}
                      placeholder="Start Date"
                      onChange={(e) =>
                        update((r) => ({
                          ...r,
                          [expKey]: r[expKey].map((x) =>
                            x.id === entry.id ? { ...x, startDate: e.target.value } : x
                          ),
                        }))
                      }
                    />
                    <Input
                      value={entry.endDate ?? ""}
                      placeholder="End Date (or Present)"
                      onChange={(e) =>
                        update((r) => ({
                          ...r,
                          [expKey]: r[expKey].map((x) =>
                            x.id === entry.id ? { ...x, endDate: e.target.value } : x
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    {entry.bullets.map((bl) => (
                      <div key={bl.id} className="flex gap-2">
                        <Input
                          value={getDisplayText(bl)}
                          placeholder="Bullet point (real accomplishment)…"
                          onChange={(e) =>
                            update((r) => ({
                              ...r,
                              [expKey]: r[expKey].map((x) =>
                                x.id === entry.id
                                  ? {
                                      ...x,
                                      bullets: x.bullets.map((b) =>
                                        b.id === bl.id
                                          ? { ...b, originalText: e.target.value, activeText: "original" }
                                          : b
                                      ),
                                    }
                                  : x
                              ),
                            }))
                          }
                        />
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            update((r) => ({
                              ...r,
                              [expKey]: r[expKey].map((x) =>
                                x.id === entry.id
                                  ? { ...x, bullets: x.bullets.filter((b) => b.id !== bl.id) }
                                  : x
                              ),
                            }))
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        update((r) => ({
                          ...r,
                          [expKey]: r[expKey].map((x) =>
                            x.id === entry.id
                              ? { ...x, bullets: [...x.bullets, createTrackedText("", "manual", "approved")] }
                              : x
                          ),
                        }))
                      }
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Bullet
                    </Button>
                  </div>
                </div>
              ))}
            </Card>
          ))}

          {/* Projects */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{en.sections.projects}</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  update((r) => ({
                    ...r,
                    projects: [
                      ...r.projects,
                      {
                        id: createId("proj"),
                        name: "",
                        techStack: [],
                        bullets: [createTrackedText("", "manual", "approved")],
                        source: "manual",
                        status: "approved",
                      },
                    ],
                  }))
                }
              >
                <Plus className="h-3.5 w-3.5" />
                {en.editor.addEntry}
              </Button>
            </div>
            {resume.projects.map((proj, idx) => (
              <div
                key={proj.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <Badge tone="neutral">{proj.source}</Badge>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        update((r) => ({ ...r, projects: moveItem(r.projects, idx, -1) }))
                      }
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        update((r) => ({ ...r, projects: moveItem(r.projects, idx, 1) }))
                      }
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-600"
                      onClick={() =>
                        update((r) => ({
                          ...r,
                          projects: r.projects.filter((x) => x.id !== proj.id),
                        }))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    value={proj.name}
                    placeholder="Project Name"
                    onChange={(e) =>
                      update((r) => ({
                        ...r,
                        projects: r.projects.map((x) =>
                          x.id === proj.id ? { ...x, name: e.target.value } : x
                        ),
                      }))
                    }
                  />
                  <Input
                    value={proj.techStack.join(", ")}
                    placeholder="Tech stack (comma-separated)"
                    onChange={(e) =>
                      update((r) => ({
                        ...r,
                        projects: r.projects.map((x) =>
                          x.id === proj.id
                            ? {
                                ...x,
                                techStack: e.target.value
                                  .split(",")
                                  .map((t) => t.trim())
                                  .filter(Boolean),
                              }
                            : x
                        ),
                      }))
                    }
                  />
                  <Input
                    value={proj.url ?? ""}
                    placeholder="Live URL (optional)"
                    onChange={(e) =>
                      update((r) => ({
                        ...r,
                        projects: r.projects.map((x) =>
                          x.id === proj.id ? { ...x, url: e.target.value } : x
                        ),
                      }))
                    }
                  />
                  <Input
                    value={proj.repoUrl ?? ""}
                    placeholder="GitHub Repo URL (optional)"
                    onChange={(e) =>
                      update((r) => ({
                        ...r,
                        projects: r.projects.map((x) =>
                          x.id === proj.id ? { ...x, repoUrl: e.target.value } : x
                        ),
                      }))
                    }
                  />
                </div>
                {proj.bullets.map((bl) => (
                  <div key={bl.id} className="flex gap-2">
                    <Input
                      value={getDisplayText(bl)}
                      placeholder="What you built or achieved…"
                      onChange={(e) =>
                        update((r) => ({
                          ...r,
                          projects: r.projects.map((x) =>
                            x.id === proj.id
                              ? {
                                  ...x,
                                  bullets: x.bullets.map((b) =>
                                    b.id === bl.id
                                      ? { ...b, originalText: e.target.value, activeText: "original" }
                                      : b
                                  ),
                                }
                              : x
                          ),
                        }))
                      }
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        update((r) => ({
                          ...r,
                          projects: r.projects.map((x) =>
                            x.id === proj.id
                              ? { ...x, bullets: x.bullets.filter((b) => b.id !== bl.id) }
                              : x
                          ),
                        }))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    update((r) => ({
                      ...r,
                      projects: r.projects.map((x) =>
                        x.id === proj.id
                          ? { ...x, bullets: [...x.bullets, createTrackedText("", "manual", "approved")] }
                          : x
                      ),
                    }))
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add Bullet
                </Button>
              </div>
            ))}
          </Card>

          {/* Certifications */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{en.sections.certifications}</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  update((r) => ({
                    ...r,
                    certifications: [
                      ...r.certifications,
                      { id: createId("cert"), name: "", source: "manual", status: "approved" },
                    ],
                  }))
                }
              >
                <Plus className="h-3.5 w-3.5" />
                {en.editor.addEntry}
              </Button>
            </div>
            {resume.certifications.map((c) => (
              <div key={c.id} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                <Input
                  value={c.name}
                  placeholder="Certification Name"
                  className="sm:col-span-2"
                  onChange={(e) =>
                    update((r) => ({
                      ...r,
                      certifications: r.certifications.map((x) =>
                        x.id === c.id ? { ...x, name: e.target.value } : x
                      ),
                    }))
                  }
                />
                <Input
                  value={c.issuer ?? ""}
                  placeholder="Issuer"
                  onChange={(e) =>
                    update((r) => ({
                      ...r,
                      certifications: r.certifications.map((x) =>
                        x.id === c.id ? { ...x, issuer: e.target.value } : x
                      ),
                    }))
                  }
                />
                <div className="flex gap-1">
                  <Input
                    value={c.date ?? ""}
                    placeholder="Year"
                    onChange={(e) =>
                      update((r) => ({
                        ...r,
                        certifications: r.certifications.map((x) =>
                          x.id === c.id ? { ...x, date: e.target.value } : x
                        ),
                      }))
                    }
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() =>
                      update((r) => ({
                        ...r,
                        certifications: r.certifications.filter((x) => x.id !== c.id),
                      }))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                </div>
              </div>
            ))}
          </Card>

          {/* Achievements, Workshops, Publications, Volunteering */}
          {(["achievements", "workshops", "publications", "volunteering"] as const).map(
            (listKey) => (
              <Card key={listKey} className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">{en.sections[listKey]}</h2>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      update((r) => ({
                        ...r,
                        [listKey]: [
                          ...r[listKey],
                          { id: createId(listKey.slice(0, 4)), title: "", source: "manual", status: "approved" },
                        ],
                      }))
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {en.editor.addEntry}
                  </Button>
                </div>
                {resume[listKey].map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 space-y-2"
                  >
                    <div className="flex gap-2">
                      <Input
                        value={item.title}
                        placeholder="Title"
                        onChange={(e) =>
                          update((r) => ({
                            ...r,
                            [listKey]: r[listKey].map((x) =>
                              x.id === item.id ? { ...x, title: e.target.value } : x
                            ),
                          }))
                        }
                      />
                      <Input
                        value={item.date ?? ""}
                        placeholder="Date"
                        className="max-w-28"
                        onChange={(e) =>
                          update((r) => ({
                            ...r,
                            [listKey]: r[listKey].map((x) =>
                              x.id === item.id ? { ...x, date: e.target.value } : x
                            ),
                          }))
                        }
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() =>
                          update((r) => ({
                            ...r,
                            [listKey]: r[listKey].filter((x) => x.id !== item.id),
                          }))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      </Button>
                    </div>
                    <Input
                      value={item.organization ?? ""}
                      placeholder="Organizer / Issuer / Venue"
                      onChange={(e) =>
                        update((r) => ({
                          ...r,
                          [listKey]: r[listKey].map((x) =>
                            x.id === item.id ? { ...x, organization: e.target.value } : x
                          ),
                        }))
                      }
                    />
                    <Input
                      value={getDisplayText(item.description)}
                      placeholder="Short factual description (optional)"
                      onChange={(e) =>
                        update((r) => ({
                          ...r,
                          [listKey]: r[listKey].map((x) =>
                            x.id === item.id
                              ? { ...x, description: createTrackedText(e.target.value, "manual", "approved") }
                              : x
                          ),
                        }))
                      }
                    />
                  </div>
                ))}
              </Card>
            )
          )}

          {/* Spoken Languages & Other */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{en.sections.languages}</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  update((r) => ({
                    ...r,
                    languages: [
                      ...r.languages,
                      { id: createId("lang"), name: "", source: "manual", status: "approved" },
                    ],
                  }))
                }
              >
                <Plus className="h-3.5 w-3.5" />
                {en.editor.addEntry}
              </Button>
            </div>
            {resume.languages.map((lang) => (
              <div key={lang.id} className="flex gap-2">
                <Input
                  value={lang.name}
                  placeholder="Language"
                  onChange={(e) =>
                    update((r) => ({
                      ...r,
                      languages: r.languages.map((x) =>
                        x.id === lang.id ? { ...x, name: e.target.value } : x
                      ),
                    }))
                  }
                />
                <Input
                  value={lang.proficiency ?? ""}
                  placeholder="Proficiency (e.g. Fluent)"
                  onChange={(e) =>
                    update((r) => ({
                      ...r,
                      languages: r.languages.map((x) =>
                        x.id === lang.id ? { ...x, proficiency: e.target.value } : x
                      ),
                    }))
                  }
                />
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() =>
                    update((r) => ({
                      ...r,
                      languages: r.languages.filter((x) => x.id !== lang.id),
                    }))
                  }
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                </Button>
              </div>
            ))}
          </Card>

          {/* Section Order */}
          <Card className="p-5 space-y-3">
            <h2 className="text-base font-semibold">{en.editor.sectionOrder}</h2>
            <div className="space-y-1.5">
              {resume.meta.sectionOrder.map((key, idx) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-lg border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 text-sm"
                >
                  <span>{en.sections[key]}</span>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={idx === 0}
                      onClick={() => moveSection(key, -1)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={idx === resume.meta.sectionOrder.length - 1}
                      onClick={() => moveSection(key, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Sticky Live Preview */}
        <div className="xl:col-span-6 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto">
          <ResumePreview resume={resume} />
        </div>
      </div>
    </div>
  );
}
