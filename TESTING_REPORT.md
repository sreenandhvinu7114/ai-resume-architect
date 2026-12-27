# Testing Report — AI Resume Architect 2.0

## Baseline (Branch `main` @ `b3e7670`)
- `npm.cmd run typecheck`: PASS (`0`)
- `npm.cmd run lint`: PASS (`0`)
- `npm.cmd test`: PASS — 3 files, 16/16 tests

## 2.0 Suite (`feature/architect-2-upgrade`)
Tests cover:
- `tests/unit/security.test.ts` — magic bytes, extension mismatch, empty file, URL sanitization, gov ID redaction, rate limiting
- `tests/unit/ats-scorer.test.ts` — repeatability, no-JD rescaling, keyword matching, non-ATS template penalty, `C++` extraction
- `tests/unit/data-and-api.test.ts` — export requirements, JSON backup round-trip, conflict decoration, `/api/status` `no-store`, `/api/chat` & `/api/extract` `503` missing key
- `tests/privacy/consent-and-storage.test.ts` — HMAC consent token issuance/tampering/provider mismatch, `POST /api/consent` 18+ enforcement, unconsented `403` rejection, gov ID document blocking, evidence verification honesty + contradiction detection
- `tests/security/ssrf-and-injection.test.ts` — SSRF host/IP/port/credential/traversal blocking, prompt-injection delimiter neutralization, cross-origin CSRF rejection, secret scrubbing in error messages, honest `memory-fallback` mode reporting
- `tests/integration/v2-modules.test.ts` — ATS 2.0 30/25/20/10/10/5 weights & required/preferred split, version comparison diff, 8 languages + Arabic RTL, STAR rubric evaluation, server-only AI provider resolution
- `tests/e2e/resume-flow.spec.ts` — Playwright end-to-end journey & 8 viewport overflow checks (run previously on v1.0; live re-execution noted in final reply).

*Note: Live external API calls (Gemini Developer API, Vertex AI, Upstash Redis, live GitHub repo fetches from server) are NOT executed in automated CI/unit runs because no production credentials are stored in this repository.*
