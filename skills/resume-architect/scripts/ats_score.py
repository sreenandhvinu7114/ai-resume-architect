#!/usr/bin/env python3
"""
Standalone deterministic ATS rubric estimator for AI Resume Architect skill.
Zero third-party dependencies. Prints structured JSON to stdout.

Usage:
  python3 ats_score.py --resume resume.txt --jd job.txt
"""
import argparse
import json
import re
from pathlib import Path

STOP_WORDS = {
    "the", "and", "for", "with", "that", "this", "from", "your", "will", "have",
    "has", "are", "you", "our", "not", "but", "can", "all", "into", "more",
    "about", "who", "what", "when", "where", "which", "their", "they", "them",
    "been", "being", "also", "such", "other", "than", "then", "work", "working",
    "team", "role", "job", "years", "year", "experience", "ability", "skills",
    "strong", "good", "must", "should", "preferred", "required", "plus",
}

ACTION_VERBS = {
    "achieved", "architected", "automated", "built", "created", "delivered",
    "designed", "developed", "engineered", "implemented", "improved", "launched",
    "led", "maintained", "managed", "optimized", "reduced", "resolved", "shipped",
    "tested", "trained", "validated", "wrote",
}


def extract_keywords(text: str, limit: int = 25) -> list[str]:
    tokens = re.findall(r"[a-zA-Z0-9+#.-]{2,}", text.lower())
    freq: dict[str, int] = {}
    for tok in tokens:
        clean = tok.strip(".-")
        if len(clean) < 2 or clean in STOP_WORDS or clean.isdigit():
            continue
        freq[clean] = freq.get(clean, 0) + 1
    return [k for k, _ in sorted(freq.items(), key=lambda x: (-x[1], x[0]))[:limit]]


def score(resume_text: str, jd_text: str) -> dict:
    r_lower = resume_text.lower()
    has_jd = len(jd_text.strip()) >= 20
    matched: list[str] = []
    missing: list[str] = []

    if has_jd:
        kws = extract_keywords(jd_text)
        for kw in kws:
            pat = re.compile(rf"(^|[^a-z0-9]){re.escape(kw)}($|[^a-z0-9])", re.I)
            if pat.search(r_lower):
                matched.append(kw)
            else:
                missing.append(kw)
        kw_ratio = len(matched) / len(kws) if kws else 0.0
    else:
        kw_ratio = 0.0

    has_email = bool(re.search(r"[^\s@]+@[^\s@]+\.[^\s@]+", resume_text))
    has_edu = "education" in r_lower
    has_skills = "skills" in r_lower
    has_exp = any(h in r_lower for h in ("experience", "internship", "projects"))

    struct_ratio = sum([has_email, has_edu, has_skills, has_exp]) / 4.0
    edu_ratio = 1.0 if has_edu else 0.0
    skills_ratio = min(1.0, 0.4 + 0.6 * kw_ratio) if (has_skills and has_jd) else (0.8 if has_skills else 0.0)

    bullets = [ln.strip(" -*•") for ln in resume_text.splitlines() if re.match(r"^\s*[-*•]\s+", ln)]
    action_hits = sum(1 for b in bullets if b.split(" ")[0].lower().strip(",.") in ACTION_VERBS)
    exp_ratio = (action_hits / len(bullets)) if bullets else (0.5 if has_exp else 0.0)

    words = len(resume_text.split())
    read_ratio = 1.0 if 160 <= words <= 900 else 0.6

    if has_jd:
        total = round(
            kw_ratio * 30
            + skills_ratio * 25
            + exp_ratio * 20
            + edu_ratio * 10
            + struct_ratio * 10
            + read_ratio * 5
        )
    else:
        raw = (
            skills_ratio * 25
            + exp_ratio * 20
            + edu_ratio * 10
            + struct_ratio * 10
            + read_ratio * 5
        )
        total = round((raw / 70.0) * 100)

    return {
        "estimatedScore": max(0, min(100, total)),
        "hasJobDescription": has_jd,
        "wordCount": words,
        "matchedKeywords": matched,
        "missingKeywords": missing,
        "disclaimer": (
            "Estimated ATS score only — not an industry standard, and guarantees "
            "neither ATS passage nor an interview."
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Deterministic ATS score estimator")
    parser.add_argument("--resume", required=True, help="Path to plain-text resume file")
    parser.add_argument("--jd", default="", help="Optional path to job description text file")
    args = parser.parse_args()

    resume_text = Path(args.resume).read_text(encoding="utf-8")
    jd_text = Path(args.jd).read_text(encoding="utf-8") if args.jd else ""
    print(json.dumps(score(resume_text, jd_text), indent=2))


if __name__ == "__main__":
    main()
