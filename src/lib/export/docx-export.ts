import { getDisplayText, type Resume } from "@/lib/schemas/resume";
import { getTemplateConfig } from "@/lib/templates/config";
import { sanitizeUrl } from "@/lib/security/sanitize";
import { en } from "@/i18n/en";

function hexToDocxColor(hex: string): string {
  return hex.replace("#", "").toUpperCase() || "1F2937";
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Generates an ATS-friendly, selectable DOCX file with clickable links
 * directly in the browser (lazy-loads `docx` only on export).
 */
export async function exportResumeToDocx(
  resume: Resume,
  fileName: string
): Promise<void> {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    ExternalHyperlink,
    HeadingLevel,
    Packer,
    Paragraph,
    TextRun,
  } = await import("docx");

  const tpl = getTemplateConfig(resume.meta.templateId);
  const accent = hexToDocxColor(resume.meta.accentColorOverride || tpl.accentColor);
  const font = tpl.fontFamily === "serif" ? "Georgia" : "Calibri";
  const align = tpl.headerAlign === "center" ? AlignmentType.CENTER : AlignmentType.LEFT;

  const children: InstanceType<typeof Paragraph>[] = [];
  const b = resume.basics;
  const fullName = getDisplayText(b.name).trim();
  const headline = getDisplayText(b.headline).trim();

  children.push(
    new Paragraph({
      alignment: align,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: fullName || "Unnamed Resume",
          bold: true,
          size: 38,
          font,
          color: "111827",
        }),
      ],
    })
  );

  if (headline) {
    children.push(
      new Paragraph({
        alignment: align,
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: headline,
            size: 21,
            font,
            color: accent,
          }),
        ],
      })
    );
  }

  // Contact line with clickable email/URL links
  const contactRuns: Array<
    InstanceType<typeof TextRun> | InstanceType<typeof ExternalHyperlink>
  > = [];
  const pushSep = () => {
    if (contactRuns.length > 0) {
      contactRuns.push(new TextRun({ text: "  |  ", size: 19, font, color: "6B7280" }));
    }
  };

  const loc = getDisplayText(b.location).trim();
  if (loc) {
    contactRuns.push(new TextRun({ text: loc, size: 19, font, color: "374151" }));
  }
  const phone = getDisplayText(b.phone).trim();
  if (phone) {
    pushSep();
    contactRuns.push(new TextRun({ text: phone, size: 19, font, color: "374151" }));
  }
  const email = getDisplayText(b.email).trim();
  if (email) {
    pushSep();
    contactRuns.push(
      new ExternalHyperlink({
        link: `mailto:${email}`,
        children: [
          new TextRun({ text: email, size: 19, font, color: accent, underline: {} }),
        ],
      })
    );
  }
  const linkItems = [
    { label: "LinkedIn", raw: getDisplayText(b.linkedin) },
    { label: "GitHub", raw: getDisplayText(b.github) },
    { label: "Portfolio", raw: getDisplayText(b.portfolio) },
  ];
  for (const li of linkItems) {
    const safe = sanitizeUrl(li.raw);
    if (safe) {
      pushSep();
      contactRuns.push(
        new ExternalHyperlink({
          link: safe,
          children: [
            new TextRun({ text: li.label, size: 19, font, color: accent, underline: {} }),
          ],
        })
      );
    }
  }

  if (contactRuns.length > 0) {
    children.push(
      new Paragraph({
        alignment: align,
        spacing: { after: 160 },
        children: contactRuns,
      })
    );
  }

  const addHeading = (title: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 180, after: 80 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 6, color: accent },
        },
        keepNext: true,
        children: [
          new TextRun({
            text: title.toUpperCase(),
            bold: true,
            size: 20,
            font,
            color: accent,
          }),
        ],
      })
    );
  };

  for (const section of resume.meta.sectionOrder) {
    if (section === "summary") {
      const summary = getDisplayText(b.summary).trim();
      if (!summary) continue;
      addHeading(en.sections.summary);
      children.push(
        new Paragraph({
          spacing: { after: 100 },
          children: [new TextRun({ text: summary, size: 20, font, color: "1F2937" })],
        })
      );
    }

    if (section === "education") {
      const items = resume.education.filter((e) => e.status === "approved");
      if (!items.length) continue;
      addHeading(en.sections.education);
      for (const e of items) {
        const dates = [e.startDate, e.endDate].filter(Boolean).join(" – ");
        children.push(
          new Paragraph({
            spacing: { before: 60, after: 20 },
            children: [
              new TextRun({ text: e.course, bold: true, size: 20, font, color: "111827" }),
              dates ? new TextRun({ text: `   |   ${dates}`, size: 19, font, color: "4B5563" }) : new TextRun({ text: "" }),
            ],
          })
        );
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: [e.institution, e.location, e.grade].filter(Boolean).join(" — "),
                size: 19,
                font,
                italics: true,
                color: "374151",
              }),
            ],
          })
        );
      }
    }

    if (section === "skills") {
      const prog = resume.skills.programmingLanguages.filter((s) => s.status === "approved").map(getDisplayText).filter(Boolean);
      const tech = resume.skills.technical.filter((s) => s.status === "approved").map(getDisplayText).filter(Boolean);
      const soft = resume.skills.soft.filter((s) => s.status === "approved").map(getDisplayText).filter(Boolean);
      if (!prog.length && !tech.length && !soft.length) continue;
      addHeading(en.sections.skills);
      if (prog.length) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({ text: "Programming Languages: ", bold: true, size: 20, font }),
              new TextRun({ text: prog.join(", "), size: 20, font }),
            ],
          })
        );
      }
      if (tech.length) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({ text: "Technical Skills: ", bold: true, size: 20, font }),
              new TextRun({ text: tech.join(", "), size: 20, font }),
            ],
          })
        );
      }
      if (soft.length) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({ text: "Soft Skills: ", bold: true, size: 20, font }),
              new TextRun({ text: soft.join(", "), size: 20, font }),
            ],
          })
        );
      }
    }

    if (section === "experience" || section === "internships") {
      const items = (section === "experience" ? resume.experience : resume.internships).filter(
        (e) => e.status === "approved"
      );
      if (!items.length) continue;
      addHeading(section === "experience" ? en.sections.experience : en.sections.internships);
      for (const e of items) {
        const dates = [e.startDate, e.current ? "Present" : e.endDate].filter(Boolean).join(" – ");
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 20 },
            keepNext: true,
            children: [
              new TextRun({ text: e.role, bold: true, size: 21, font, color: "111827" }),
              new TextRun({ text: ` — ${e.company}`, size: 20, font, color: "374151" }),
              dates ? new TextRun({ text: `  (${dates})`, size: 19, font, color: "4B5563" }) : new TextRun({ text: "" }),
            ],
          })
        );
        for (const bl of e.bullets) {
          const text = getDisplayText(bl).trim();
          if (!text) continue;
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 35 },
              children: [new TextRun({ text, size: 19, font, color: "1F2937" })],
            })
          );
        }
      }
    }

    if (section === "projects") {
      const items = resume.projects.filter((p) => p.status === "approved");
      if (!items.length) continue;
      addHeading(en.sections.projects);
      for (const p of items) {
        const runs: Array<InstanceType<typeof TextRun> | InstanceType<typeof ExternalHyperlink>> = [
          new TextRun({ text: p.name, bold: true, size: 21, font, color: "111827" }),
        ];
        if (p.techStack.length) {
          runs.push(
            new TextRun({
              text: `  |  ${p.techStack.join(", ")}`,
              size: 19,
              font,
              italics: true,
              color: "4B5563",
            })
          );
        }
        const safeUrl = sanitizeUrl(p.url || p.repoUrl);
        if (safeUrl) {
          runs.push(new TextRun({ text: "  ", size: 18, font }));
          runs.push(
            new ExternalHyperlink({
              link: safeUrl,
              children: [
                new TextRun({ text: "Link", size: 18, font, color: accent, underline: {} }),
              ],
            })
          );
        }
        children.push(new Paragraph({ spacing: { before: 80, after: 20 }, keepNext: true, children: runs }));
        for (const bl of p.bullets) {
          const text = getDisplayText(bl).trim();
          if (!text) continue;
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 35 },
              children: [new TextRun({ text, size: 19, font, color: "1F2937" })],
            })
          );
        }
      }
    }

    if (section === "certifications") {
      const items = resume.certifications.filter((c) => c.status === "approved");
      if (!items.length) continue;
      addHeading(en.sections.certifications);
      for (const c of items) {
        const runs: Array<InstanceType<typeof TextRun> | InstanceType<typeof ExternalHyperlink>> = [
          new TextRun({ text: c.name, bold: true, size: 19, font }),
          new TextRun({
            text: [c.issuer, c.date].filter(Boolean).length
              ? ` — ${[c.issuer, c.date].filter(Boolean).join(", ")}`
              : "",
            size: 19,
            font,
            color: "4B5563",
          }),
        ];
        const safeUrl = sanitizeUrl(c.url);
        if (safeUrl) {
          runs.push(new TextRun({ text: "  ", size: 18, font }));
          runs.push(
            new ExternalHyperlink({
              link: safeUrl,
              children: [new TextRun({ text: "Verify", size: 18, font, color: accent, underline: {} })],
            })
          );
        }
        children.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 35 }, children: runs }));
      }
    }

    if (
      section === "achievements" ||
      section === "workshops" ||
      section === "publications" ||
      section === "volunteering"
    ) {
      const items = resume[section].filter((x) => x.status === "approved");
      if (!items.length) continue;
      addHeading(en.sections[section]);
      for (const item of items) {
        const desc = getDisplayText(item.description).trim();
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 40 },
            children: [
              new TextRun({ text: item.title, bold: true, size: 19, font }),
              new TextRun({
                text: [item.organization, item.date].filter(Boolean).length
                  ? ` — ${[item.organization, item.date].filter(Boolean).join(", ")}`
                  : "",
                size: 19,
                font,
                color: "4B5563",
              }),
              desc ? new TextRun({ text: `: ${desc}`, size: 19, font, color: "1F2937" }) : new TextRun({ text: "" }),
            ],
          })
        );
      }
    }

    if (section === "languages") {
      const items = resume.languages.filter((l) => l.status === "approved");
      if (!items.length) continue;
      addHeading(en.sections.languages);
      children.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: items
                .map((l) => (l.proficiency ? `${l.name} (${l.proficiency})` : l.name))
                .join(", "),
              size: 19,
              font,
            }),
          ],
        })
      );
    }

    if (section === "other") {
      const items = resume.other.filter((o) => o.status === "approved");
      if (!items.length) continue;
      addHeading(en.sections.other);
      for (const o of items) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({ text: `${o.heading}: `, bold: true, size: 19, font }),
              new TextRun({ text: getDisplayText(o.details), size: 19, font }),
            ],
          })
        );
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, fileName);
}
