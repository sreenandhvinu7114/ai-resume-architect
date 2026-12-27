"use client";

import { useMemo } from "react";
import { AlertTriangle, Check, Copy, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { getDisplayText, type Resume, type SectionKey } from "@/lib/schemas/resume";
import { getTemplateConfig } from "@/lib/templates/config";
import { sanitizeUrl } from "@/lib/security/sanitize";
import {
  RESUME_LANGUAGES,
  getResumeLanguagePack,
  type SupportedResumeLanguage,
} from "@/lib/i18n/languages";
import { en } from "@/i18n/en";
import { Badge, cn } from "@/components/ui/primitives";

function sectionPlainText(resume: Resume, key: SectionKey): string {
  const b = resume.basics;
  switch (key) {
    case "summary":
      return getDisplayText(b.summary);
    case "education":
      return resume.education
        .filter((e) => e.status === "approved")
        .map(
          (e) =>
            `${e.course} — ${e.institution} (${[e.startDate, e.endDate].filter(Boolean).join(" – ")})${e.grade ? ` | ${e.grade}` : ""}`
        )
        .join("\n");
    case "skills":
      return [
        resume.skills.programmingLanguages.filter((s) => s.status === "approved").map(getDisplayText).join(", "),
        resume.skills.technical.filter((s) => s.status === "approved").map(getDisplayText).join(", "),
        resume.skills.soft.filter((s) => s.status === "approved").map(getDisplayText).join(", "),
      ]
        .filter(Boolean)
        .join("\n");
    case "experience":
    case "internships":
      return resume[key]
        .filter((e) => e.status === "approved")
        .map(
          (e) =>
            `${e.role} — ${e.company}\n${e.bullets.map((bl) => `• ${getDisplayText(bl)}`).join("\n")}`
        )
        .join("\n\n");
    case "projects":
      return resume.projects
        .filter((p) => p.status === "approved")
        .map(
          (p) =>
            `${p.name}${p.techStack.length ? ` (${p.techStack.join(", ")})` : ""}\n${p.bullets.map((bl) => `• ${getDisplayText(bl)}`).join("\n")}`
        )
        .join("\n\n");
    case "certifications":
      return resume.certifications
        .filter((c) => c.status === "approved")
        .map((c) => `${c.name}${c.issuer ? ` — ${c.issuer}` : ""}${c.date ? ` (${c.date})` : ""}`)
        .join("\n");
    case "achievements":
    case "workshops":
    case "publications":
    case "volunteering":
      return resume[key]
        .filter((x) => x.status === "approved")
        .map((x) => `${x.title}${x.organization ? ` — ${x.organization}` : ""}${getDisplayText(x.description) ? `: ${getDisplayText(x.description)}` : ""}`)
        .join("\n");
    case "languages":
      return resume.languages
        .filter((l) => l.status === "approved")
        .map((l) => (l.proficiency ? `${l.name} (${l.proficiency})` : l.name))
        .join(", ");
    case "other":
      return resume.other
        .filter((o) => o.status === "approved")
        .map((o) => `${o.heading}: ${getDisplayText(o.details)}`)
        .join("\n");
  }
}

export function ResumePreview({
  resume,
  compact = false,
  showMetaBar = true,
}: {
  resume: Resume;
  compact?: boolean;
  showMetaBar?: boolean;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [resumeLang, setResumeLang] = useState<SupportedResumeLanguage>("en");
  const langPack = getResumeLanguagePack(resumeLang);
  const tpl = getTemplateConfig(resume.meta.templateId);
  const accent = resume.meta.accentColorOverride || tpl.accentColor;

  // Estimate overflow conservatively from approved content volume
  const estimatedLines = useMemo(() => {
    let lines = 4; // header
    if (getDisplayText(resume.basics.summary)) lines += 4;
    lines += resume.education.filter((e) => e.status === "approved").length * 3;
    const skillsCount =
      resume.skills.technical.length +
      resume.skills.programmingLanguages.length +
      resume.skills.soft.length;
    if (skillsCount > 0) lines += 3 + Math.ceil(skillsCount / 8);
    for (const e of [...resume.experience, ...resume.internships]) {
      if (e.status !== "approved") continue;
      lines += 3 + e.bullets.length * 1.6;
    }
    for (const p of resume.projects) {
      if (p.status !== "approved") continue;
      lines += 3 + p.bullets.length * 1.5;
    }
    lines += resume.certifications.filter((c) => c.status === "approved").length * 1.4;
    lines +=
      (resume.achievements.length +
        resume.workshops.length +
        resume.publications.length +
        resume.volunteering.length) *
      1.6;
    if (resume.languages.length > 0) lines += 2;
    lines += resume.other.length * 2;
    return Math.round(lines);
  }, [resume]);

  const maxLines = resume.meta.pageTarget === 1 ? 52 : 104;
  const overflows = estimatedLines > maxLines;

  const copySection = async (key: SectionKey) => {
    const text = sectionPlainText(resume, key);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const b = resume.basics;
  const fullName = getDisplayText(b.name).trim();
  const headline = getDisplayText(b.headline).trim();
  const email = getDisplayText(b.email).trim();
  const phone = getDisplayText(b.phone).trim();
  const location = getDisplayText(b.location).trim();
  const linkedin = sanitizeUrl(getDisplayText(b.linkedin));
  const github = sanitizeUrl(getDisplayText(b.github));
  const portfolio = sanitizeUrl(getDisplayText(b.portfolio));

  const fontClass =
    tpl.fontFamily === "serif"
      ? "font-serif"
      : tpl.fontFamily === "mono-accent"
        ? "font-sans"
        : "font-sans";

  const paddingClass = compact
    ? "p-4 text-[10px]"
    : tpl.density === "compact"
      ? "p-5 sm:p-7 text-[12px]"
      : tpl.density === "spacious"
        ? "p-7 sm:p-10 text-[13px]"
        : "p-6 sm:p-8 text-[12.5px]";

  const headingEl = (key: SectionKey, title: string) => (
    <div className="group flex items-center justify-between gap-2 mb-1.5">
      <h3
        className={cn(
          "w-full font-bold tracking-wider uppercase",
          compact ? "text-[9px]" : "text-[11px]",
          tpl.headingStyle === "uppercase-rule" && "border-b pb-0.5",
          tpl.headingStyle === "classic-serif" && "border-b pb-0.5 font-serif tracking-wide",
          tpl.headingStyle === "minimal-caps" && "tracking-[0.16em] text-zinc-700",
          tpl.headingStyle === "clean-accent" && "border-l-2 pl-2"
        )}
        style={{
          color: tpl.headingStyle === "minimal-caps" ? "#27272a" : accent,
          borderColor: accent,
        }}
      >
        {title}
      </h3>
      {!compact && (
        <button
          type="button"
          onClick={() => copySection(key)}
          className="no-print opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity p-1 rounded hover:bg-zinc-100 text-zinc-500 cursor-pointer shrink-0"
          title={`Copy ${title}`}
          aria-label={`Copy ${title} section`}
        >
          {copiedKey === key ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      )}
    </div>
  );

  const renderSection = (key: SectionKey) => {
    const label = langPack.sections[key];
    if (key === "summary") {
      const text = getDisplayText(b.summary).trim();
      if (!text) return null;
      return (
        <section key={key} className="mb-3.5">
          {headingEl(key, label)}
          <p className="leading-relaxed text-zinc-800 whitespace-pre-line">{text}</p>
        </section>
      );
    }

    if (key === "education") {
      const items = resume.education.filter((e) => e.status === "approved");
      if (!items.length) return null;
      return (
        <section key={key} className="mb-3.5">
          {headingEl(key, label)}
          <div className="space-y-2">
            {items.map((e) => (
              <div key={e.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="font-semibold text-zinc-950">{e.course}</span>
                  <span className="text-[0.9em] text-zinc-600 tabular-nums">
                    {[e.startDate, e.endDate].filter(Boolean).join(" – ")}
                  </span>
                </div>
                <p className="text-[0.94em] text-zinc-700">
                  {[e.institution, e.location, e.grade].filter(Boolean).join(" · ")}
                </p>
                {getDisplayText(e.details) && (
                  <p className="text-[0.92em] text-zinc-600 mt-0.5">
                    {getDisplayText(e.details)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (key === "skills") {
      const prog = resume.skills.programmingLanguages
        .filter((s) => s.status === "approved")
        .map(getDisplayText)
        .filter(Boolean);
      const tech = resume.skills.technical
        .filter((s) => s.status === "approved")
        .map(getDisplayText)
        .filter(Boolean);
      const soft = resume.skills.soft
        .filter((s) => s.status === "approved")
        .map(getDisplayText)
        .filter(Boolean);
      if (!prog.length && !tech.length && !soft.length) return null;
      return (
        <section key={key} className="mb-3.5">
          {headingEl(key, en.sections.skills)}
          <div className="space-y-1 text-zinc-800 leading-snug">
            {prog.length > 0 && (
              <p>
                <span className="font-semibold text-zinc-950">Programming Languages: </span>
                {prog.join(", ")}
              </p>
            )}
            {tech.length > 0 && (
              <p>
                <span className="font-semibold text-zinc-950">Technical Skills: </span>
                {tech.join(", ")}
              </p>
            )}
            {soft.length > 0 && (
              <p>
                <span className="font-semibold text-zinc-950">Soft Skills: </span>
                {soft.join(", ")}
              </p>
            )}
          </div>
        </section>
      );
    }

    if (key === "experience" || key === "internships") {
      const items = resume[key].filter((e) => e.status === "approved");
      if (!items.length) return null;
      return (
        <section key={key} className="mb-3.5">
          {headingEl(key, en.sections[key])}
          <div className="space-y-2.5">
            {items.map((e) => (
              <div key={e.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="font-semibold text-zinc-950">{e.role}</span>
                  <span className="text-[0.9em] text-zinc-600 tabular-nums">
                    {[e.startDate, e.current ? "Present" : e.endDate]
                      .filter(Boolean)
                      .join(" – ")}
                  </span>
                </div>
                <p className="text-[0.94em] text-zinc-700 mb-1">
                  {[e.company, e.location].filter(Boolean).join(" · ")}
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-zinc-800">
                  {e.bullets.map((bl) => {
                    const txt = getDisplayText(bl).trim();
                    return txt ? <li key={bl.id}>{txt}</li> : null;
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (key === "projects") {
      const items = resume.projects.filter((p) => p.status === "approved");
      if (!items.length) return null;
      return (
        <section key={key} className="mb-3.5">
          {headingEl(key, en.sections.projects)}
          <div className="space-y-2.5">
            {items.map((p) => {
              const safeUrl = sanitizeUrl(p.url || p.repoUrl);
              return (
                <div key={p.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="font-semibold text-zinc-950">
                      {p.name}
                      {p.techStack.length > 0 && (
                        <span className="font-normal text-zinc-600">
                          {" "}
                          | {p.techStack.join(", ")}
                        </span>
                      )}
                    </span>
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline text-[0.88em]"
                        style={{ color: accent }}
                      >
                        Link
                      </a>
                    )}
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-zinc-800 mt-0.5">
                    {p.bullets.map((bl) => {
                      const txt = getDisplayText(bl).trim();
                      return txt ? <li key={bl.id}>{txt}</li> : null;
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    if (key === "certifications") {
      const items = resume.certifications.filter((c) => c.status === "approved");
      if (!items.length) return null;
      return (
        <section key={key} className="mb-3.5">
          {headingEl(key, en.sections.certifications)}
          <ul className="list-disc pl-4 space-y-0.5 text-zinc-800">
            {items.map((c) => (
              <li key={c.id}>
                <span className="font-semibold text-zinc-950">{c.name}</span>
                {[c.issuer, c.date].filter(Boolean).length > 0 && (
                  <span className="text-zinc-600">
                    {" "}
                    — {[c.issuer, c.date].filter(Boolean).join(", ")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      );
    }

    if (
      key === "achievements" ||
      key === "workshops" ||
      key === "publications" ||
      key === "volunteering"
    ) {
      const items = resume[key].filter((x) => x.status === "approved");
      if (!items.length) return null;
      return (
        <section key={key} className="mb-3.5">
          {headingEl(key, en.sections[key])}
          <ul className="list-disc pl-4 space-y-1 text-zinc-800">
            {items.map((x) => {
              const desc = getDisplayText(x.description).trim();
              return (
                <li key={x.id}>
                  <span className="font-semibold text-zinc-950">{x.title}</span>
                  {[x.organization, x.date].filter(Boolean).length > 0 && (
                    <span className="text-zinc-600">
                      {" "}
                      — {[x.organization, x.date].filter(Boolean).join(", ")}
                    </span>
                  )}
                  {desc && <span>: {desc}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      );
    }

    if (key === "languages") {
      const items = resume.languages.filter((l) => l.status === "approved");
      if (!items.length) return null;
      return (
        <section key={key} className="mb-3.5">
          {headingEl(key, en.sections.languages)}
          <p className="text-zinc-800">
            {items
              .map((l) => (l.proficiency ? `${l.name} (${l.proficiency})` : l.name))
              .join(", ")}
          </p>
        </section>
      );
    }

    if (key === "other") {
      const items = resume.other.filter((o) => o.status === "approved");
      if (!items.length) return null;
      return (
        <section key={key} className="mb-3.5">
          {headingEl(key, en.sections.other)}
          <div className="space-y-1 text-zinc-800">
            {items.map((o) => (
              <p key={o.id}>
                <span className="font-semibold text-zinc-950">{o.heading}: </span>
                {getDisplayText(o.details)}
              </p>
            ))}
          </div>
        </section>
      );
    }

    return null;
  };

  const sidebarKeys: SectionKey[] = ["skills", "education", "certifications", "languages"];
  const isSidebar = tpl.layout === "sidebar-left";
  const hasAnySection = resume.meta.sectionOrder.some((k) => renderSection(k) !== null);

  return (
    <div className="space-y-2.5">
      {showMetaBar && !compact && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="neutral">{tpl.name}</Badge>
            {tpl.atsSafe ? (
              <Badge tone="emerald">
                <ShieldCheck className="h-3 w-3" />
                {en.templates.atsSafe}
              </Badge>
            ) : (
              <Badge tone="amber">
                <AlertTriangle className="h-3 w-3" />
                {en.templates.styled}
              </Badge>
            )}
            <Badge tone="neutral">{resume.meta.pageTarget} page target</Badge>
            <select
              aria-label="Resume heading language"
              value={resumeLang}
              onChange={(e) => setResumeLang(e.target.value as SupportedResumeLanguage)}
              className="min-h-7 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 text-xs"
            >
              {RESUME_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeLabel} ({l.label})
                </option>
              ))}
            </select>
          </div>

          {overflows && (
            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
              <AlertTriangle className="h-3.5 w-3.5" />
              Likely overflows {resume.meta.pageTarget} page(s) — consider trimming bullets or switching to 2 pages.
            </span>
          )}
        </div>
      )}

      <article
        dir={langPack.dir}
        lang={langPack.code}
        className={cn(
          "print-only-sheet mx-auto w-full max-w-[794px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white text-zinc-900 shadow-sm",
          fontClass,
          paddingClass
        )}
      >
        <header
          className={cn(
            "mb-4",
            tpl.headerAlign === "center" ? "text-center" : "text-left"
          )}
        >
          <h1
            className={cn(
              "font-bold tracking-tight text-zinc-950",
              compact ? "text-sm" : "text-2xl sm:text-[26px]"
            )}
          >
            {fullName || (
              <span className="text-zinc-400 font-medium">Your Full Name</span>
            )}
          </h1>
          {headline && (
            <p
              className={cn("font-medium mt-0.5", compact ? "text-[9px]" : "text-sm")}
              style={{ color: accent }}
            >
              {headline}
            </p>
          )}
          <div
            className={cn(
              "mt-1.5 flex flex-wrap gap-x-2.5 gap-y-0.5 text-zinc-600",
              compact ? "text-[8px]" : "text-[11px]",
              tpl.headerAlign === "center" ? "justify-center" : "justify-start"
            )}
          >
            {location && <span>{location}</span>}
            {phone && <span>{phone}</span>}
            {email && (
              <a href={`mailto:${email}`} className="underline" style={{ color: accent }}>
                {email}
              </a>
            )}
            {linkedin && (
              <a href={linkedin} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: accent }}>
                LinkedIn
              </a>
            )}
            {github && (
              <a href={github} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: accent }}>
                GitHub
              </a>
            )}
            {portfolio && (
              <a href={portfolio} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: accent }}>
                Portfolio
              </a>
            )}
            {!location && !phone && !email && (
              <span className="text-zinc-400">
                Add email or phone to enable export
              </span>
            )}
          </div>
        </header>

        {!hasAnySection ? (
          <div className="py-10 text-center text-zinc-400 text-xs">
            Start chatting, upload a document, or open the Editor to see your live ATS-friendly resume take shape here.
          </div>
        ) : isSidebar ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
            <div className="sm:col-span-1 sm:border-r sm:border-zinc-200 sm:pr-4">
              {resume.meta.sectionOrder
                .filter((k) => sidebarKeys.includes(k))
                .map(renderSection)}
            </div>
            <div className="sm:col-span-2">
              {resume.meta.sectionOrder
                .filter((k) => !sidebarKeys.includes(k))
                .map(renderSection)}
            </div>
          </div>
        ) : (
          <div>{resume.meta.sectionOrder.map(renderSection)}</div>
        )}
      </article>
    </div>
  );
}
