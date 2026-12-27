# AI Provider Architecture — AI Resume Architect 2.0

## Provider-Independent Design
- Shared contract: `src/lib/ai/types.ts` (`AIProvider`, `ProviderCapabilities`, `AIProviderDisclosure`, `GenerateStructuredOptions`, `TokenUsage`).
- Registry: `src/lib/ai/registry.ts` resolves the active adapter **strictly from server env var `AI_PROVIDER`** (never from client input, never silently switches vendors).
- Adapters in `src/lib/ai/providers/`:
  - `gemini-developer.ts` — Google Gemini Developer API (AI Studio)
  - `vertex-ai.ts` — Google Cloud Vertex AI (enterprise)
  - `unconfigured.ts` — Safe manual-only disabled mode (`AI_PROVIDER=none`)
- Legacy imports (`src/lib/ai/provider.ts`, `gemini.ts`, `index.ts`) re-export from the new architecture for 100% backward compatibility.

## Google Terms & Commercial Eligibility Assessment

| Adapter | `commercialConsumerEligible` | Age Restriction | Training Policy | Recommendation |
|---|---|---|---|---|
| `gemini-developer` (AI Studio) | **false** | **18+ only** — terms prohibit apps directed at or likely to be accessed by minors | Free/unpaid keys allow product-improvement use & human review | Prototyping, portfolio demos with **fictional data**, verified 18+ internal use only |
| `vertex-ai` (Google Cloud) | **true** | Governed by enterprise Cloud agreement & applicable privacy law | Customer data **not** used to train foundation models | **Recommended production provider** for commercial/public consumer launch |
| `none` (Manual mode) | **true** | None | No external AI calls | Always safe fallback |

Before launching a public commercial service serving real user resumes, switch `AI_PROVIDER=vertex-ai` (with `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, and enterprise credentials) or implement an adapter for another commercially licensed provider.
