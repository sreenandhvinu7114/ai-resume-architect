# Changelog

## 2.0.0 — Branch `feature/architect-2-upgrade`
### Added
- Server-enforced HMAC-SHA256 consent tokens (`src/lib/privacy/consent.ts`, `GET/POST /api/consent`) and `useSessionStore` (`aiFetch`).
- Shared API guard (`src/lib/security/api-guard.ts`) enforcing same-origin validation, body caps, distributed rate limiting, daily budget caps, provider check, and consent token check.
- Distributed Upstash Redis REST rate limiter with honest `memory-fallback` reporting.
- Provider-independent AI architecture (`src/lib/ai/types.ts`, `registry.ts`, `providers/gemini-developer.ts`, `providers/vertex-ai.ts`, `providers/unconfigured.ts`).
- SSRF-safe GitHub URL validator & bounded fetcher (`src/lib/security/ssrf.ts`) + `/api/github-analysis` + `/portfolio` page.
- Evidence Engine (`src/lib/schemas/evidence.ts`, `src/lib/evidence/engine.ts`) with contradiction & duplicate warnings, displayed on `/dashboard`.
- Configurable ATS 2.0 scoring weights (30/25/20/10/10/5) + required/preferred qualification splitting.
- Deterministic resume version comparison (`src/lib/resume/compare.ts`) on `/dashboard`.
- Job Application Intelligence (`/applications`, `useJobStore`, `/api/cover-letter`).
- Career Intelligence dedicated page (`/career`).
- Interview Intelligence workspace (`/interviews`, `/api/interviews`, offline STAR rubric evaluator).
- Multilingual resume headings & Arabic RTL (`src/lib/i18n/languages.ts`) supporting `en`, `ml`, `ta`, `hi`, `fr`, `de`, `es`, `ar`.
- Live Privacy Dashboard in `/settings`.
- Independent Agensi.io skill package in `skills/resume-architect/` with standalone `scripts/ats_score.py`.
- Privacy, security, and integration Vitest suites.

### Fixed
- Standardized repository license on MIT (`LICENSE`, `package.json`).
- Enhanced sensitive identity-document blocking and prompt-injection neutralization.
- Added `X-Accel-Buffering: no` for SSE streaming on Vercel.
- Scoped `upgrade-insecure-requests` CSP directive to HTTPS/Vercel.

## 1.0.0 — `main` (`b3e7670`)
- Initial AI Resume Architect release: landing, workspace, editor, 10 templates, ATS v1, dashboard, settings, PDF/DOCX/JSON exports, PWA, CI workflow.
