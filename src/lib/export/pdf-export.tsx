import React from "react";
import { getDisplayText, type Resume, type SectionKey } from "@/lib/schemas/resume";
import { getTemplateConfig } from "@/lib/templates/config";
import { sanitizeUrl } from "@/lib/security/sanitize";
import { en } from "@/i18n/en";

let fontsRegistered = false;

async function ensureFontsRegistered(Font: typeof import("@react-pdf/renderer").Font) {
  if (fontsRegistered) return;
  try {
    // Self-hosted static Noto Sans TTFs support Latin, extended Unicode, and the ₹ symbol
    const res = await fetch("/fonts/NotoSans-Regular.ttf", { method: "HEAD" });
    if (res.ok) {
      Font.register({
        family: "NotoSans",
        fonts: [
          { src: "/fonts/NotoSans-Regular.ttf", fontWeight: 400 },
          { src: "/fonts/NotoSans-Bold.ttf", fontWeight: 700 },
          { src: "/fonts/NotoSans-Italic.ttf", fontStyle: "italic", fontWeight: 400 },
        ],
      });
      fontsRegistered = true;
    }
  } catch {
    // Fallback cleanly to Helvetica if custom font file fails to fetch offline
  }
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
 * Generates an ATS-safe, selectable PDF directly in the browser using
 * @react-pdf/renderer (lazy-loaded on export). Matches template settings.
 */
export async function exportResumeToPdf(
  resume: Resume,
  fileName: string
): Promise<void> {
  const { Document, Font, Link, Page, StyleSheet, Text, View, pdf } = await import(
    "@react-pdf/renderer"
  );

  await ensureFontsRegistered(Font);

  const tpl = getTemplateConfig(resume.meta.templateId);
  const accent = resume.meta.accentColorOverride || tpl.accentColor;
  const baseFont = fontsRegistered ? "NotoSans" : tpl.fontFamily === "serif" ? "Times-Roman" : "Helvetica";
  const pad = tpl.density === "compact" ? 28 : tpl.density === "spacious" ? 42 : 34;

  const styles = StyleSheet.create({
    page: {
      padding: pad,
      fontFamily: baseFont,
      fontSize: tpl.density === "compact" ? 9 : 9.5,
      lineHeight: 1.38,
      color: "#1f2937",
      backgroundColor: "#ffffff",
    },
    header: {
      marginBottom: 12,
      textAlign: tpl.headerAlign,
    },
    name: {
      fontSize: 20,
      fontWeight: 700,
      color: "#111827",
      marginBottom: 3,
    },
    headline: {
      fontSize: 10.5,
      color: accent,
      marginBottom: 4,
    },
    contactRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: tpl.headerAlign === "center" ? "center" : "flex-start",
      gap: 6,
      fontSize: 8.5,
      color: "#4b5563",
    },
    link: {
      color: accent,
      textDecoration: "none",
    },
    section: {
      marginBottom: tpl.density === "compact" ? 8 : 11,
    },
    sectionTitle: {
      fontSize: 9.5,
      fontWeight: 700,
      color: accent,
      textTransform: "uppercase",
      letterSpacing: 0.7,
      borderBottomWidth: 1,
      borderBottomColor: accent,
      paddingBottom: 2,
      marginBottom: 5,
    },
    entryHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 1,
    },
    entryTitle: {
      fontWeight: 700,
      color: "#111827",
      fontSize: 9.8,
    },
    entrySub: {
      color: "#374151",
      fontSize: 9,
      marginBottom: 2,
    },
    dateText: {
      fontSize: 8.5,
      color: "#4b5563",
    },
    bulletRow: {
      flexDirection: "row",
      marginBottom: 2,
      paddingLeft: 4,
    },
    bulletDot: {
      width: 9,
      fontSize: 9,
      color: accent,
    },
    bulletText: {
      flex: 1,
      fontSize: 9,
      color: "#1f2937",
    },
    twoCol: {
      flexDirection: "row",
      gap: 16,
    },
    sidebarCol: {
      width: "32%",
      borderRightWidth: 1,
      borderRightColor: "#e5e7eb",
      paddingRight: 10,
    },
    mainCol: {
      width: "68%",
    },
  });

  const renderSection = (key: SectionKey): React.ReactElement | null => {
    const b = resume.basics;
    if (key === "summary") {
      const txt = getDisplayText(b.summary).trim();
      if (!txt) return null;
      return (
        <View key={key} style={styles.section}>
          <Text style={styles.sectionTitle}>{en.sections.summary}</Text>
          <Text>{txt}</Text>
        </View>
      );
    }

    if (key === "education") {
      const items = resume.education.filter((e) => e.status === "approved");
      if (!items.length) return null;
      return (
        <View key={key} style={styles.section}>
          <Text style={styles.sectionTitle}>{en.sections.education}</Text>
          {items.map((e) => (
            <View key={e.id} style={{ marginBottom: 4 }} wrap={false}>
              <View style={styles.entryHeader}>
                <Text style={styles.entryTitle}>{e.course}</Text>
                <Text style={styles.dateText}>
                  {[e.startDate, e.endDate].filter(Boolean).join(" – ")}
                </Text>
              </View>
              <Text style={styles.entrySub}>
                {[e.institution, e.location, e.grade].filter(Boolean).join(" · ")}
              </Text>
            </View>
          ))}
        </View>
      );
    }

    if (key === "skills") {
      const prog = resume.skills.programmingLanguages.filter((s) => s.status === "approved").map(getDisplayText).filter(Boolean);
      const tech = resume.skills.technical.filter((s) => s.status === "approved").map(getDisplayText).filter(Boolean);
      const soft = resume.skills.soft.filter((s) => s.status === "approved").map(getDisplayText).filter(Boolean);
      if (!prog.length && !tech.length && !soft.length) return null;
      return (
        <View key={key} style={styles.section}>
          <Text style={styles.sectionTitle}>{en.sections.skills}</Text>
          {prog.length > 0 && (
            <Text style={{ marginBottom: 2 }}>
              <Text style={{ fontWeight: 700 }}>Languages: </Text>
              {prog.join(", ")}
            </Text>
          )}
          {tech.length > 0 && (
            <Text style={{ marginBottom: 2 }}>
              <Text style={{ fontWeight: 700 }}>Technical: </Text>
              {tech.join(", ")}
            </Text>
          )}
          {soft.length > 0 && (
            <Text>
              <Text style={{ fontWeight: 700 }}>Soft Skills: </Text>
              {soft.join(", ")}
            </Text>
          )}
        </View>
      );
    }

    if (key === "experience" || key === "internships") {
      const items = resume[key].filter((e) => e.status === "approved");
      if (!items.length) return null;
      return (
        <View key={key} style={styles.section}>
          <Text style={styles.sectionTitle}>{en.sections[key]}</Text>
          {items.map((e) => (
            <View key={e.id} style={{ marginBottom: 6 }} wrap={false}>
              <View style={styles.entryHeader}>
                <Text style={styles.entryTitle}>{e.role}</Text>
                <Text style={styles.dateText}>
                  {[e.startDate, e.current ? "Present" : e.endDate].filter(Boolean).join(" – ")}
                </Text>
              </View>
              <Text style={styles.entrySub}>
                {[e.company, e.location].filter(Boolean).join(" · ")}
              </Text>
              {e.bullets.map((bl) => {
                const txt = getDisplayText(bl).trim();
                if (!txt) return null;
                return (
                  <View key={bl.id} style={styles.bulletRow}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>{txt}</Text>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      );
    }

    if (key === "projects") {
      const items = resume.projects.filter((p) => p.status === "approved");
      if (!items.length) return null;
      return (
        <View key={key} style={styles.section}>
          <Text style={styles.sectionTitle}>{en.sections.projects}</Text>
          {items.map((p) => {
            const safeUrl = sanitizeUrl(p.url || p.repoUrl);
            return (
              <View key={p.id} style={{ marginBottom: 6 }} wrap={false}>
                <View style={styles.entryHeader}>
                  <Text style={styles.entryTitle}>
                    {p.name}
                    {p.techStack.length > 0 ? ` — ${p.techStack.join(", ")}` : ""}
                  </Text>
                  {safeUrl ? (
                    <Link src={safeUrl} style={styles.link}>
                      Link
                    </Link>
                  ) : null}
                </View>
                {p.bullets.map((bl) => {
                  const txt = getDisplayText(bl).trim();
                  if (!txt) return null;
                  return (
                    <View key={bl.id} style={styles.bulletRow}>
                      <Text style={styles.bulletDot}>•</Text>
                      <Text style={styles.bulletText}>{txt}</Text>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      );
    }

    if (key === "certifications") {
      const items = resume.certifications.filter((c) => c.status === "approved");
      if (!items.length) return null;
      return (
        <View key={key} style={styles.section}>
          <Text style={styles.sectionTitle}>{en.sections.certifications}</Text>
          {items.map((c) => (
            <View key={c.id} style={styles.bulletRow}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.bulletText}>
                <Text style={{ fontWeight: 700 }}>{c.name}</Text>
                {[c.issuer, c.date].filter(Boolean).length
                  ? ` — ${[c.issuer, c.date].filter(Boolean).join(", ")}`
                  : ""}
              </Text>
            </View>
          ))}
        </View>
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
        <View key={key} style={styles.section}>
          <Text style={styles.sectionTitle}>{en.sections[key]}</Text>
          {items.map((x) => {
            const desc = getDisplayText(x.description).trim();
            return (
              <View key={x.id} style={styles.bulletRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>
                  <Text style={{ fontWeight: 700 }}>{x.title}</Text>
                  {[x.organization, x.date].filter(Boolean).length
                    ? ` — ${[x.organization, x.date].filter(Boolean).join(", ")}`
                    : ""}
                  {desc ? `: ${desc}` : ""}
                </Text>
              </View>
            );
          })}
        </View>
      );
    }

    if (key === "languages") {
      const items = resume.languages.filter((l) => l.status === "approved");
      if (!items.length) return null;
      return (
        <View key={key} style={styles.section}>
          <Text style={styles.sectionTitle}>{en.sections.languages}</Text>
          <Text>
            {items
              .map((l) => (l.proficiency ? `${l.name} (${l.proficiency})` : l.name))
              .join(", ")}
          </Text>
        </View>
      );
    }

    if (key === "other") {
      const items = resume.other.filter((o) => o.status === "approved");
      if (!items.length) return null;
      return (
        <View key={key} style={styles.section}>
          <Text style={styles.sectionTitle}>{en.sections.other}</Text>
          {items.map((o) => (
            <Text key={o.id} style={{ marginBottom: 2 }}>
              <Text style={{ fontWeight: 700 }}>{o.heading}: </Text>
              {getDisplayText(o.details)}
            </Text>
          ))}
        </View>
      );
    }

    return null;
  };

  const b = resume.basics;
  const email = getDisplayText(b.email).trim();
  const phone = getDisplayText(b.phone).trim();
  const location = getDisplayText(b.location).trim();
  const linkedin = sanitizeUrl(getDisplayText(b.linkedin));
  const github = sanitizeUrl(getDisplayText(b.github));
  const portfolio = sanitizeUrl(getDisplayText(b.portfolio));

  const sidebarKeys: SectionKey[] = ["skills", "education", "certifications", "languages"];
  const isSidebar = tpl.layout === "sidebar-left";

  const doc = (
    <Document title={fileName} author={getDisplayText(b.name) || "AI Resume Architect"}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.name}>{getDisplayText(b.name) || "Unnamed Resume"}</Text>
          {getDisplayText(b.headline) ? (
            <Text style={styles.headline}>{getDisplayText(b.headline)}</Text>
          ) : null}
          <View style={styles.contactRow}>
            {location ? <Text>{location}</Text> : null}
            {phone ? <Text>{phone}</Text> : null}
            {email ? (
              <Link src={`mailto:${email}`} style={styles.link}>
                {email}
              </Link>
            ) : null}
            {linkedin ? (
              <Link src={linkedin} style={styles.link}>
                LinkedIn
              </Link>
            ) : null}
            {github ? (
              <Link src={github} style={styles.link}>
                GitHub
              </Link>
            ) : null}
            {portfolio ? (
              <Link src={portfolio} style={styles.link}>
                Portfolio
              </Link>
            ) : null}
          </View>
        </View>

        {isSidebar ? (
          <View style={styles.twoCol}>
            <View style={styles.sidebarCol}>
              {resume.meta.sectionOrder
                .filter((k) => sidebarKeys.includes(k))
                .map(renderSection)}
            </View>
            <View style={styles.mainCol}>
              {resume.meta.sectionOrder
                .filter((k) => !sidebarKeys.includes(k))
                .map(renderSection)}
            </View>
          </View>
        ) : (
          resume.meta.sectionOrder.map(renderSection)
        )}
      </Page>
    </Document>
  );

  const blob = await pdf(doc).toBlob();
  triggerBlobDownload(blob, fileName);
}
