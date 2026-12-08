"""Metric helpers for the algorithm evaluation harness.

All metrics follow standard IR conventions; empty-set behaviour is made
explicit so results are deterministic and reproducible.
"""

from __future__ import annotations

import math


def precision_recall_f1(
    predicted: set[str], actual: set[str]
) -> tuple[float, float, float]:
    """Pair-level precision / recall / F1 over two sets of labels.

    Conventions for empty sets:
    - no predictions and no actuals  → (1, 1, 1): both agree nothing applies
    - no predictions, actuals exist  → precision 0 (nothing found)
    - no actuals, predictions exist  → recall 0 (nothing to find)
    """
    if predicted:
        precision = len(predicted & actual) / len(predicted)
    else:
        precision = 1.0 if not actual else 0.0

    if actual:
        recall = len(predicted & actual) / len(actual)
    else:
        recall = 1.0 if not predicted else 0.0

    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return precision, recall, f1


def micro_prf(pairs: list[tuple[set[str], set[str]]]) -> tuple[float, float, float]:
    """Corpus-level (micro) precision / recall / F1 summed over all pairs."""
    tp = sum(len(pred & actual) for pred, actual in pairs)
    fp = sum(len(pred - actual) for pred, actual in pairs)
    fn = sum(len(actual - pred) for pred, actual in pairs)

    precision = tp / (tp + fp) if tp + fp else 1.0
    recall = tp / (tp + fn) if tp + fn else 1.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return precision, recall, f1


def macro_average(values: list[float]) -> float:
    """Unweighted mean; empty input → 0 (never silently perfect)."""
    return sum(values) / len(values) if values else 0.0


def ndcg_at_k(ranked_grades: list[float], k: int) -> float:
    """Normalized Discounted Cumulative Gain@k.

    `ranked_grades` are graded relevance (0-3) in the order the algorithm
    produced; the ideal ranking is derived from the same grades sorted
    descending, so a perfect ordering scores 1.0.
    """
    dcg = sum(grade / math.log2(index + 2) for index, grade in enumerate(ranked_grades[:k]))
    ideal = sorted(ranked_grades, reverse=True)[:k]
    idcg = sum(grade / math.log2(index + 2) for index, grade in enumerate(ideal))
    return dcg / idcg if idcg > 0 else 0.0


def precision_at_k(ranked_grades: list[float], k: int, relevant_at: float) -> float:
    """Fraction of the top-k results a reviewer considers relevant (grade ≥ threshold)."""
    if k <= 0:
        return 0.0
    top = ranked_grades[:k]
    return sum(1 for grade in top if grade >= relevant_at) / k


def hit_rate_at_k(ranked_grades: list[float], k: int, relevant_at: float) -> float:
    """1.0 when at least one relevant result appears in the top k."""
    return 1.0 if any(grade >= relevant_at for grade in ranked_grades[:k]) else 0.0


def reciprocal_rank(ranked_grades: list[float], relevant_at: float) -> float:
    """1 / position of the first relevant result (0 when none)."""
    for index, grade in enumerate(ranked_grades):
        if grade >= relevant_at:
            return 1.0 / (index + 1)
    return 0.0
