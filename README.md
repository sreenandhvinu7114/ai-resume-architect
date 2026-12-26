# AI Resume Architect

A private, truthful, ATS-friendly resume builder built with Next.js (App Router), strict TypeScript, Tailwind CSS v4, and a pluggable server-side AI provider (Gemini by default).

Users build accurate resumes through natural conversation and document uploads with **no account, no database, no persistent personal storage, and no formatting knowledge required**.

---

## Priority Rules

1. **Privacy:** Nothing personal is stored permanently. Resume data, chat messages, and uploads live in browser memory only.
2. **Truthfulness:** Never invent or exaggerate user information, metrics, dates, or skills.
3. **Working functionality:** No mock data, fake buttons, or placeholder features.
4. **Simplicity & free-tier hosting:** Single Next.js app deployable directly to Vercel (primary) or Netlify (secondary).
5. **Visual polish:** Calm, modern, accessible (WCAG 2.2 AA), mobile-first UI with light and dark modes.

---

## Important Privacy & AI Terms Notice

- **In-memory only:** Refreshing or closing the tab erases everything. Only non-personal preferences (`theme` and `language`) are saved in `localStorage`. Use **Export → JSON Backup**, **PDF**, or **DOCX** to keep your work or move between devices.
- **External AI processing:** Before any AI request runs, the app asks for explicit consent and explains that submitted text is forwarded to the configured external AI provider, which may retain it under its own policy. This app cannot promise deletion from third-party systems.
- **Free/unpaid Gemini API key warning:** Unpaid Gemini API usage allows Google to use submitted content to improve its products, including possible human review. Google states not to send personal information to the unpaid tier. **Use only made-up/fictional data with a free key.** Real resumes require a billing-enabled (paid) API key or another provider with suitable data terms.
- **Age requirement:** This application is intended for **users aged 18 and over**, in line with Gemini API terms.
- **No government IDs:** Uploaded documents and extracted text are screened to avoid storing or forwarding government identification numbers (Aadhaar, PAN, SSN, passport, etc.).

---

## Features

- **Landing page** with clear privacy explanation and quick entry into Workspace or Editor.
- **Conversational Workspace** with split Chat + Live Preview (tabs on phones/portrait tablets), SSE streaming replies, Stop, Retry, Skip, Back, Edit earlier answer, Return to incomplete sections, progress bar, and before/after rewrite approval cards.
- **Document Upload & Verification:** Accepts PDF, DOCX, JPG, JPEG, PNG, and WEBP. Validates content magic bytes, extracts text-based PDFs (`pdfjs-dist` with local worker) and DOCX (`mammoth`) directly in the browser, compresses images/scanned pages below 4 MB, asks explicit confirmation before OCR, discards files immediately, and shows a Review Card with source file, confidence, conflicts, accept/edit/reject before anything enters the resume.
- **Direct Editor** for every resume section with add, remove, reorder entries, reorder sections, page target (1 or 2 pages), and Original vs. Improved toggles.
- **10 Templates** built from one shared config-driven engine: Modern Professional, Minimalist, Corporate, Software Engineer, AI & Data Science, Fresher, Student, Internship, Academic, and Creative (labeled as two-column styled layout).
- **Deterministic ATS Analyzer:** Scores out of 100 (`35` Keyword match, `20` Completeness & order, `20` Format & parsing safety, `15` Bullet & writing quality, `10` Length & readability; rescales to 100 when no JD is pasted). Optional AI insights and non-destructive role tailoring into a new version.
- **Session Dashboard:** Multi-version management (create, duplicate, rename, delete, switch), completion %, latest ATS result, and validated multi-version JSON backup import/export.
- **Real Browser Export:** Selectable PDF (`@react-pdf/renderer`, with Noto Sans font support when hosted in `public/fonts/`), DOCX (`docx`) with clickable links, Print stylesheet, copy-any-section, and filename generation based on name + version.
- **Career Assistant:** Optional actions for improving wording, headlines, objectives, LinkedIn summary, recruiter expectations, skill gaps, and academic projects.
- **PWA & Offline Support:** Web app manifest, offline fallback page, static-asset-only service worker (never caches API responses or user data), and non-intrusive update banner that never reloads mid-session without consent.

---

## Architecture

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) + Tailwind CSS v4.
- **State:** Pure in-memory Zustand store (`src/store/useResumeStore.ts`) with zero persistence middleware.
- **Validation:** Zod v4 for single-source-of-truth `Resume` schema, backup files, every API route request, and every AI structured output.
- **AI Layer:** Small `AIProvider` interface (`src/lib/ai/provider.ts`) with Gemini (`@google/genai`) as the default implementation (`src/lib/ai/gemini.ts`). Retries once on JSON/schema failure.
- **Security:** Server-only API keys, CSP and security headers in `next.config.ts`, `Cache-Control: no-store` on API responses, per-IP best-effort in-memory rate limiting, request timeouts, magic-byte validation, URL sanitization, and prompt-injection delimiters (`<untrusted_document>`, `<untrusted_jd>`).
  - *Note on rate limiting:* In-memory rate limits are best-effort on serverless platforms (Vercel/Netlify) because function instances do not share memory. Always configure a spending cap/budget alert directly with your AI provider.
- **Internationalization:** All UI copy lives in `src/i18n/en.ts`.

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
   *(On Windows PowerShell with restricted script execution, use `npm.cmd`.)*

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your server-side key:
   ```bash
   cp .env.example .env.local
   ```
   Required variables:
   - `AI_PROVIDER=gemini`
   - `AI_MODEL=gemini-3.8-flash` (verify current models at https://ai.google.dev/gemini-api/docs/models)
   - `GEMINI_API_KEY=...` (never prefix with `NEXT_PUBLIC_`)

   The app also works without an API key for manual editing, live preview, templates, deterministic ATS checks, JSON backups, and PDF/DOCX exports.

3. **Optional Unicode / Rupee (`₹`) PDF fonts:**
   Place static `.ttf` files (`NotoSans-Regular.ttf`, `NotoSans-Bold.ttf`, `NotoSans-Italic.ttf`) in `public/fonts/` so `@react-pdf/renderer` embeds extended Unicode glyphs including `₹` completely offline. If absent, PDF export falls back cleanly to standard built-in fonts.

4. **Run locally:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## Verification & Testing

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint
npm test            # Vitest unit tests (schemas, ATS scorer, security, API routes)
npm run build       # Production build
npm run test:e2e    # Playwright E2E test suite
```

---

## Deployment

### Vercel (Primary)
1. Push this repository to GitHub (the `main` branch is configured for production).
2. Go to Vercel → **Add New Project** → import your GitHub repository.
3. Framework preset (**Next.js**), build command, and Node version (`>=22`) are detected automatically via `vercel.json` and `package.json`.
4. Add environment variables in **Settings → Environment Variables**:
   - `AI_PROVIDER` = `gemini` (Config)
   - `AI_MODEL` = `gemini-3.8-flash` (Config — verify current model names at https://ai.google.dev/gemini-api/docs/models)
   - `GEMINI_API_KEY` = your key (**Secret** — never prefix with `NEXT_PUBLIC_`; use a paid/billing-enabled key for real resumes)
   - Optional: `RATE_LIMIT_MAX_REQUESTS`, `RATE_LIMIT_WINDOW_MS`, `AI_REQUEST_TIMEOUT_MS`
5. Deploy from `main`. Every future push to `main` triggers automatic production deploys, and pull requests automatically receive preview URLs. GitHub Actions CI (`.github/workflows/ci.yml`) runs `typecheck`, `lint`, `test`, and `build` on every push and PR.

### Netlify (Secondary)
1. Push this repository to GitHub.
2. Go to Netlify → **Add new site → Import an existing project** → select the repo.
3. Netlify automatically detects Next.js (`@netlify/plugin-nextjs`) and uses `npm run build`.
4. Add the same server-side environment variables in **Site configuration → Environment variables**.
5. Deploy from `main` for automatic deploys on push.

---

## License

MIT — built as a clean, student-friendly, portfolio-ready project.
