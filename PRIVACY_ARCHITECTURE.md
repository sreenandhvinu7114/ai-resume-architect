# Privacy Architecture — AI Resume Architect 2.0

## Default Data Policy
- **Zero resume database** (no Supabase, no Postgres, no MongoDB, no cloud file storage).
- **In-memory only:** Resume versions (`useResumeStore`), job applications (`useJobStore`), chats, consent tokens (`useSessionStore`), and extracted review items vanish on refresh or **Clear All Data**.
- Only non-personal preferences (`theme`, `language`) are written to `localStorage`.
- **No third-party analytics, ads, or trackers.**
- **No PII in server logs** — `safeLog()` records only timestamp, level, event code, route name, status, and mode.
- **Response headers:** All API routes return `Cache-Control: no-store, no-cache, must-revalidate, private`.
- **Service Worker (`public/sw.js`):** Caches only safe immutable static files (`/fonts/`, `/icons/`, `/manifest.webmanifest`, `/offline.html`). Never caches `/api/` or user data.

## Server-Enforced Consent Flow
1. User clicks an AI-powered action.
2. UI checks `useSessionStore.getState().hasValidConsentToken()`.
3. If absent/expired, `ConsentModal` shows configured provider, model, retention policy, and 18+ requirement.
4. On explicit acceptance, client calls `POST /api/consent` with `{ ageConfirmed: true, acceptedTerms: true, purposes }`.
5. Server signs a short-lived HMAC-SHA256 token (default TTL: 3600s) and returns it (kept in browser memory only).
6. Every AI call includes header `x-consent-token`. `guardAIRequest()` verifies signature, expiry, and matching `provider` using `crypto.timingSafeEqual()`. Requests without a valid token are rejected with `403 CONSENT_REQUIRED`.
7. Users can inspect active consent, non-PII transmission metadata (endpoint + byte size + provider only), and revoke consent anytime in **Privacy Dashboard (`/settings`)**.

## Document & Identity Protection
- PDFs and DOCX files are parsed **locally in the browser** (`pdfjs-dist` with local `/pdf.worker.min.mjs`, `mammoth`).
- Images and scanned PDFs are resized/compressed below 4 MB locally and require explicit confirmation before OCR.
- `detectSensitiveDocumentContent()` halts automatic forwarding of government identity documents (Aadhaar, PAN, SSN, passport, driving license, voter ID).
- Complete deletion from external AI providers is **never** promised where third-party retention policies apply.
