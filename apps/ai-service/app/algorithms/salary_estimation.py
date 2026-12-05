"""Salary estimation — initial statistical model (percentiles of comparable
historical records). Upgrade path: regression models (scikit-learn) once
enough cleaned platform data exists.

Comparability of a historical record is a weighted similarity:
    50% shared skills · 30% experience proximity · 20% location match
Records below the similarity threshold fall back to the global sample.
"""

import math
from statistics import median

from app.schemas.analysis import SalaryEstimateRequest, SalaryEstimateResponse
from app.utils.text import normalize_skill

SIMILARITY_THRESHOLD = 0.3
SKILL_WEIGHT = 0.5
EXPERIENCE_WEIGHT = 0.3
LOCATION_WEIGHT = 0.2
# Experience distance (years) at which closeness becomes 0.
EXPERIENCE_WINDOW = 5.0


def _skill_overlap(required: list[str], known: list[str]) -> float:
    if not required:
        return 1.0  # no skill filter → neutral
    required_slugs = {normalize_skill(s) for s in required if normalize_skill(s)}
    if not required_slugs:
        return 1.0
    known_slugs = {normalize_skill(s) for s in known}
    return len(required_slugs & known_slugs) / len(required_slugs)


def _experience_closeness(target: int, other: int) -> float:
    return max(0.0, 1.0 - abs(target - other) / EXPERIENCE_WINDOW)


def _location_match(target: str | None, other: str | None) -> float:
    if not target or not other:
        return 0.5  # unknown location on either side → neutral
    return 1.0 if normalize_skill(target) == normalize_skill(other) else 0.0


def _similarity(request: SalaryEstimateRequest, entry) -> float:
    return round(
        SKILL_WEIGHT * _skill_overlap(request.skills, entry.skills)
        + EXPERIENCE_WEIGHT * _experience_closeness(request.experience_years, entry.experience_years)
        + LOCATION_WEIGHT * _location_match(request.location, entry.location),
        3,
    )


def _percentile(sorted_values: list[float], p: float) -> float:
    if not sorted_values:
        return 0.0
    if len(sorted_values) == 1:
        return sorted_values[0]
    index = (len(sorted_values) - 1) * p
    lower = math.floor(index)
    upper = math.ceil(index)
    if lower == upper:
        return sorted_values[int(index)]
    return sorted_values[lower] + (sorted_values[upper] - sorted_values[lower]) * (index - lower)


def estimate_salary(request: SalaryEstimateRequest) -> SalaryEstimateResponse:
    if not request.history:
        return SalaryEstimateResponse(
            min=0.0,
            median=0.0,
            max=0.0,
            currency=request.currency,
            period=request.period,
            sample_size=0,
            method="insufficient data — no salary history supplied",
        )

    comparable = [entry for entry in request.history if _similarity(request, entry) >= SIMILARITY_THRESHOLD]
    method = "percentiles of comparable records (skills/experience/location similarity)"
    sample = comparable

    if len(sample) < 3:
        # Not enough comparable records → fall back to the whole sample.
        sample = list(request.history)
        method = "percentiles of all records (comparable sample too small)"

    salaries = sorted(entry.salary for entry in sample)
    return SalaryEstimateResponse(
        min=round(_percentile(salaries, 0.25), 2),
        median=round(median(salaries), 2),
        max=round(_percentile(salaries, 0.75), 2),
        currency=request.currency,
        period=request.period,
        sample_size=len(salaries),
        method=method,
    )
