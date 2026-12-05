"""Duplicate detection — similarity-based (initial approach).

Combines two cheap signals:
    * normalized token overlap (order-insensitive, good for rephrased text)
    * RapidFuzz ratio (character-level similarity)

Upgrade path: semantic similarity (embeddings) for paraphrased duplicates.

Typical uses: duplicate job postings, repeated applications, duplicate
employer records. Thresholds are tunable per use case — 85 is a pragmatic
starting point; always review borderline cases manually.
"""

from rapidfuzz import fuzz

from app.utils.text import normalize_text

DEFAULT_THRESHOLD = 85.0


def similarity(text_a: str, text_b: str) -> float:
    """0-100 similarity between two texts (max of two fuzzy measures)."""
    a = normalize_text(text_a)
    b = normalize_text(text_b)
    if not a or not b:
        return 0.0
    return float(max(fuzz.ratio(a, b), fuzz.token_set_ratio(a, b)))


def is_duplicate(text_a: str, text_b: str, threshold: float = DEFAULT_THRESHOLD) -> tuple[bool, float]:
    """Return (is_duplicate, similarity_score)."""
    score = similarity(text_a, text_b)
    return score >= threshold, score


def find_duplicate_pairs(
    items: list[str],
    threshold: float = DEFAULT_THRESHOLD,
) -> list[tuple[int, int, float]]:
    """Compare every pair; return (index_a, index_b, score) above threshold.

    O(n²) — fine for the moderation batch sizes this runs on. For larger
    volumes, block candidates by shared tokens/keys first.
    """
    duplicates: list[tuple[int, int, float]] = []
    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            score = similarity(items[i], items[j])
            if score >= threshold:
                duplicates.append((i, j, score))
    return duplicates
