# Evidence & Truthfulness Rules

Every claim proposed for a resume must carry transparent provenance:

| Field | Allowed Values / Format |
|---|---|
| `claim` | Exact factual statement |
| `category` | Education, Skill, Experience, Internship, Project, Certification, Achievement, Publication, Language |
| `sourceType` | `upload`, `user_description`, `github`, `manual` |
| `sourceReference` | Filename, repo URL, or `"user message"` |
| `confidence` | `0.0`–`1.0` |
| `confirmationStatus` | `awaiting_confirmation`, `confirmed`, `edited`, `rejected` |
| `verificationStatus` | `extracted_from_source_unverified` OR `user_declared_unverified` |

## Strict Prohibitions
- **Never** label a claim `"verified"` or `"independently verified"` merely because it was extracted from an uploaded PDF or stated by the user.
- **Never** invent percentages, latency improvements, revenue numbers, team sizes, or user counts. Ask: *"Do you have a real figure for this? If not, we will describe the scope honestly without numbers."*
- **Always** flag contradictions (e.g., end date earlier than start date, fresher level with "8+ years experience" summary, duplicate skills across buckets).
- **Always** screen out government IDs (Aadhaar, PAN, SSN, passport, driving license, voter ID, bank/card numbers).
