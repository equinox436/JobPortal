"""Skill matching (algorithm #1 of the initial five).

Approach: normalized exact matching with a fuzzy fallback (RapidFuzz), so
"REST API", "rest-api" and minor spelling variants compare as equal.
Upgrade path (later phase): semantic similarity via sentence-transformers.

Scores are decision-support information only — the matched/missing lists are
always returned so employers can inspect the criteria and candidates can
correct their profiles.
"""

import re
from dataclasses import dataclass, field

from rapidfuzz import fuzz

from app.utils.text import normalize_skill


@dataclass
class SkillMatchResult:
    score: float  # 0-100
    matched: list[str] = field(default_factory=list)
    missing: list[str] = field(default_factory=list)


def match_skills(
    required: list[str],
    candidate: list[str],
    fuzzy_threshold: int = 90,
) -> SkillMatchResult:
    """Compare a job's required skills against a candidate's skills.

    Score = matched / required × 100 (equal weight per skill, as in the
    project's example: 3 of 4 skills → 75%).
    """
    required = [s for s in required if normalize_skill(s)]
    if not required:
        return SkillMatchResult(score=0.0)

    candidate_slugs = {normalize_skill(s) for s in candidate if normalize_skill(s)}

    matched: list[str] = []
    missing: list[str] = []

    for skill in required:
        slug = normalize_skill(skill)
        if slug in candidate_slugs:
            matched.append(skill)
            continue

        # Fuzzy fallback for close variants ("restful-api" vs "rest-api").
        best = max((fuzz.ratio(slug, other) for other in candidate_slugs), default=0)
        if best >= fuzzy_threshold:
            matched.append(skill)
        else:
            missing.append(skill)

    score = round(len(matched) / len(required) * 100, 1)
    return SkillMatchResult(score=score, matched=matched, missing=missing)


def extract_skills(
    text: str,
    known_skills: list[str],
    min_confidence: int = 90,
) -> list[tuple[str, float]]:
    """Rule-based dictionary extraction from free text (resume / job post).

    Returns (skill, confidence) pairs. Phase 6 upgrade: NLP-based extraction
    (spaCy / transformers) for skills missing from the dictionary.
    """
    lowered = text.lower()
    # Slugify the whole text once so slugs can be searched with word bounds.
    slug_text = normalize_skill(text)

    found: list[tuple[str, float]] = []
    for skill in known_skills:
        if not skill.strip():
            continue

        # 1) word-boundary phrase match (case-insensitive) → highest confidence
        phrase = rf"(?<![a-z0-9]){re.escape(skill.lower())}(?![a-z0-9])"
        if re.search(phrase, lowered):
            if 100.0 >= min_confidence:
                found.append((skill, 100.0))
            continue

        # 2) slug match with word boundaries (avoids "node" hitting "nodejs")
        slug = normalize_skill(skill)
        if not slug:
            continue
        if re.search(rf"(?<![a-z0-9]){re.escape(slug)}(?![a-z0-9])", slug_text):
            if 95.0 >= min_confidence:
                found.append((skill, 95.0))

    # De-duplicate, best confidence first
    seen: set[str] = set()
    unique: list[tuple[str, float]] = []
    for skill, confidence in sorted(found, key=lambda item: -item[1]):
        key = skill.lower()
        if key not in seen:
            seen.add(key)
            unique.append((skill, confidence))
    return unique
