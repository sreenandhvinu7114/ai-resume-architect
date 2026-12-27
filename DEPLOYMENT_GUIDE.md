# Deployment Guide — AI Resume Architect 2.0

## Pre-Deployment Checklist
1. `npm ci`
2. `npm run typecheck`
3. `npm run lint`
4. `npm test`
5. `npm run build`
6. Confirm zero secrets in `.next/static` and `.env*` gitignored.

## Vercel Environment Variables
| Variable | Type | Required | Notes |
|---|---|---|---|
| `AI_PROVIDER` | Config | Yes | `gemini-developer`, `vertex-ai` (recommended for commercial), or `none` |
| `AI_MODEL` | Config | Yes | e.g., `gemini-3.8-flash` or `gemini-2.5-flash` (Vertex) |
| `GEMINI_API_KEY` | **Secret** | For `gemini-developer` | Never prefix with `NEXT_PUBLIC_` |
| `GOOGLE_CLOUD_PROJECT` | Config | For `vertex-ai` | GCP project ID |
| `GOOGLE_CLOUD_LOCATION` | Config | For `vertex-ai` | e.g., `us-central1` |
| `CONSENT_SECRET` | **Secret** | **Recommended** | 64-char hex random secret for multi-instance token validation |
| `UPSTASH_REDIS_REST_URL` | Config | Recommended | Enables globally distributed rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | **Secret** | Recommended | Paired with Upstash URL |
| `AI_DAILY_REQUEST_CAP` | Config | Optional | Default `200` per instance/day |
| `GITHUB_API_TOKEN` | **Secret** | Optional | Read-only public repo rate-limit boost |

## Branch & Release Policy
- Develop on `feature/architect-2-upgrade` → open PR → verify Vercel **Preview Deployment**.
- Do **not** merge to `main` / promote to production without explicit owner approval and smoke-testing.
