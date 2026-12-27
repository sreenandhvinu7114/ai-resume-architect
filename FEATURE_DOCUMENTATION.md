# Feature Documentation — AI Resume Architect 2.0

| Module | Route(s) | Status | Key Capabilities |
|---|---|---|---|
| Landing | `/` | Completed | Clear value prop, privacy notice, direct links to Studio & Editor |
| AI Resume Studio | `/workspace` | Completed | Split chat + live preview (mobile tabs), SSE streaming, Stop/Retry/Skip/Back, rewrite diff approval, skill confirmation chips, upload modal, career tools |
| Direct Editor | `/editor` | Completed | Edit/add/remove/reorder every section, page target (1/2), Original vs Improved toggle |
| Evidence Engine | `/dashboard` | Completed | Source & confirmation ledger (`extracted_from_source_unverified` / `user_declared_unverified`), contradiction & duplicate warnings |
| ATS Intelligence 2.0 | `/ats` | Completed | Configurable deterministic weights (30/25/20/10/10/5), required vs preferred split, matched/missing keywords, optional AI insights & tailoring |
| Version Comparison | `/dashboard` | Completed | Deterministic diff of summary, section order, added/removed skills, entry counts, ATS delta |
| Job Application Tracker | `/applications` | Completed | In-memory tracker (8 statuses), JD match score, extracted requirements, notes, checklist, AI cover letter drafts (`/api/cover-letter`) |
| Career Intelligence | `/career` | Completed | 7 truthful career guidance actions (headlines, objectives, LinkedIn, recruiter expectations, skill gaps, academic projects) |
| Interview Intelligence | `/interviews` | Completed | 6 question categories, grounded AI question generation (`/api/interviews`), offline deterministic STAR-method 6-dimension rubric |
| GitHub & Portfolio | `/portfolio` | Completed | SSRF-guarded read-only GitHub metadata + README analysis (`/api/github-analysis`), prompt-injection warnings, one-click add to resume projects |
| Multilingual Preview | Live Preview | Partial | 8 languages (`en`, `ml`, `ta`, `hi`, `fr`, `de`, `es`, `ar` RTL) for resume headings & direction; original prose preserved intact. Full AI prose translation not yet implemented. |
| Templates | `/templates` | Completed | 10 configs sharing one engine, accent color override, ATS-safe vs styled labels |
| Privacy Dashboard | `/settings` | Completed | Live consent token status & revoke, metadata-only transmission log, provider eligibility notice, theme, shortcuts, Clear All |
| Export Engine | All studio pages | Completed | Selectable PDF (`@react-pdf/renderer` + bundled Noto Sans TTFs for `₹`), DOCX (`docx`) with clickable links, Print, JSON multi-version backup |
| Agensi Skill | `skills/resume-architect/` | Completed (Unpublished) | Standalone AgentSkills/Agensi package + `scripts/ats_score.py` |
