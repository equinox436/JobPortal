"""Runs the five initial algorithms over the labeled dataset.

Segments and the algorithm each covers:

1. skill matching          → set-level precision/recall/F1 per pair (+ micro)
2. job-candidate matching  → binary "would progress" decision (score ≥ 70)
                              vs human relevance (grade ≥ 2): P/R/F1
3. candidate ranking       → NDCG@5 + top-1 accuracy over graded scenarios
4. job recommendation      → NDCG@5, precision@3, MRR, hit-rate@3
5. smart job alerts        → precision/recall/F1 of the delivery threshold
                              (score ≥ 70 mirrors the production threshold)

GATES below freeze current quality as regression thresholds: every
`tests/test_evaluation.py` run asserts observed ≥ gate.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

from app.algorithms.candidate_ranking import rank_candidates
from app.algorithms.job_matching import match_job_to_candidate
from app.algorithms.job_recommendation import recommend_jobs
from app.algorithms.duplicate_detection import is_duplicate
from app.algorithms.fraud_detection import screen_posting
from app.algorithms.skill_matching import match_skills
from app.evaluation import metrics
from app.schemas.common import CandidateProfile, JobProfile

DATASET_PATH = Path(__file__).with_name("dataset.json")

# Mirrors the smart-alert delivery threshold (Phase 7) and the "would
# progress" cut-off used for the binary match-decision segment.
ALERT_SCORE_THRESHOLD = 70.0

# Relevant = human grade at or above this value (2 = strong fit).
RELEVANT_GRADE = 2.0

# Regression gates: observed metric must be ≥ gate. Set just below the
# observed values with margin, tight enough to catch real regressions.
GATES: dict[str, dict[str, float]] = {
    "skill_matching": {"macro_f1": 0.75, "micro_f1": 0.85},
    "match_decisions": {"precision": 0.70, "recall": 0.90, "f1": 0.80},
    "candidate_ranking": {"ndcg_at_5": 0.85, "top1_accuracy": 0.60},
    "job_recommendation": {
        "ndcg_at_5": 0.90,
        "precision_at_3": 0.75,
        "mrr": 0.90,
        "hit_rate_at_3": 0.50,
    },
    "smart_alerts": {"precision": 0.55, "recall": 0.90, "f1": 0.70},
    # Moderation segments (rule-based; human-review-only in production).
    "fraud_screening": {"precision": 0.80, "recall": 0.80, "f1": 0.80},
    # duplicate recall observed at 0.667: morphology variants are a known
    # miss (see segment notes); gate set just below observed with margin.
    "duplicate_detection": {"precision": 0.90, "recall": 0.60, "f1": 0.70},
}


@dataclass
class SegmentReport:
    name: str
    metrics: dict[str, float]
    sample_size: int
    notes: list[str] = field(default_factory=list)


@dataclass
class EvaluationReport:
    dataset_meta: dict[str, str]
    segments: list[SegmentReport]
    dataset_counts: dict[str, int]

    def all_gates_pass(self) -> bool:
        return all(
            self.segment_metrics().get(f"{segment}.{metric}", 0.0) >= gate
            for segment, gates in GATES.items()
            for metric, gate in gates.items()
        )

    def segment_metrics(self) -> dict[str, float]:
        return {
            f"{segment.name}.{name}": value
            for segment in self.segments
            for name, value in segment.metrics.items()
        }


def load_dataset() -> dict:
    with DATASET_PATH.open(encoding="utf-8") as handle:
        return json.load(handle)


def _round(values: dict[str, float]) -> dict[str, float]:
    return {name: round(value, 3) for name, value in values.items()}


def evaluate_skill_matching(dataset: dict) -> SegmentReport:
    """Algorithm #1: matched-skill lists vs human-accepted matches."""
    pairs: list[tuple[set[str], set[str]]] = []
    per_case_f1: list[float] = []

    for case in dataset["skill_cases"]:
        result = match_skills(case["required"], case["candidate"])
        predicted = set(result.matched)
        actual = set(case["human_matched"])
        pairs.append((predicted, actual))
        per_case_f1.append(metrics.precision_recall_f1(predicted, actual)[2])

    micro_p, micro_r, micro_f1 = metrics.micro_prf(pairs)
    computed = {
        "macro_precision": metrics.macro_average(
            [metrics.precision_recall_f1(p, a)[0] for p, a in pairs]
        ),
        "macro_recall": metrics.macro_average(
            [metrics.precision_recall_f1(p, a)[1] for p, a in pairs]
        ),
        "macro_f1": metrics.macro_average(per_case_f1),
        "micro_precision": micro_p,
        "micro_recall": micro_r,
        "micro_f1": micro_f1,
    }
    return SegmentReport(
        name="skill_matching",
        metrics=_round(computed),
        sample_size=len(pairs),
        notes=["fuzzy threshold 90; aliases like 'Postgres'/'TS' are a known miss"],
    )


def evaluate_match_decisions(dataset: dict) -> SegmentReport:
    """Algorithm #2: score ≥ 70 = would-progress vs human grade ≥ 2."""
    tp = fp = fn = tn = 0

    for scenario in dataset["ranking_scenarios"]:
        job = JobProfile(**scenario["job"])
        for entry in scenario["candidates"]:
            profile = CandidateProfile(**entry["profile"])
            score = match_job_to_candidate(job, profile).score
            predicted = score >= ALERT_SCORE_THRESHOLD
            relevant = entry["human_grade"] >= RELEVANT_GRADE
            if predicted and relevant:
                tp += 1
            elif predicted:
                fp += 1
            elif relevant:
                fn += 1
            else:
                tn += 1

    precision = tp / (tp + fp) if tp + fp else 1.0
    recall = tp / (tp + fn) if tp + fn else 1.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return SegmentReport(
        name="match_decisions",
        metrics=_round({"precision": precision, "recall": recall, "f1": f1}),
        sample_size=tp + fp + fn + tn,
        notes=[
            f"confusion: TP={tp} FP={fp} FN={fn} TN={tn}",
            "borderline scores at exactly 70 flip the decision",
        ],
    )


def evaluate_candidate_ranking(dataset: dict) -> SegmentReport:
    """Algorithm #4: ranked applicants vs graded human ordering."""
    ndcgs: list[float] = []
    top1_hits = 0
    total = 0

    for scenario in dataset["ranking_scenarios"]:
        job = JobProfile(**scenario["job"])
        profiles = [CandidateProfile(**entry["profile"]) for entry in scenario["candidates"]]
        grades = [float(entry["human_grade"]) for entry in scenario["candidates"]]
        grade_by_id = {
            entry["profile"]["id"]: float(entry["human_grade"])
            for entry in scenario["candidates"]
        }

        ranked = rank_candidates(job, profiles)
        ranked_grades = [grade_by_id[item.candidate.id] for item in ranked]

        ndcgs.append(metrics.ndcg_at_k(ranked_grades, 5))
        best_possible = max(grades)
        if ranked_grades and ranked_grades[0] == best_possible and best_possible >= RELEVANT_GRADE:
            top1_hits += 1
        total += 1

    return SegmentReport(
        name="candidate_ranking",
        metrics=_round(
            {
                "ndcg_at_5": metrics.macro_average(ndcgs),
                "top1_accuracy": top1_hits / total if total else 0.0,
            }
        ),
        sample_size=total,
        notes=["tie-break is experience-descending; overqualification is not modeled"],
    )


def evaluate_job_recommendation(dataset: dict) -> SegmentReport:
    """Algorithm #3: recommended order vs graded human relevance."""
    ndcgs: list[float] = []
    precisions: list[float] = []
    mrrs: list[float] = []
    hits: list[float] = []

    for scenario in dataset["recommendation_scenarios"]:
        profile = CandidateProfile(**scenario["candidate"])
        jobs = [JobProfile(**entry["job"]) for entry in scenario["jobs"]]
        grade_by_id = {entry["job"]["id"]: float(entry["human_grade"]) for entry in scenario["jobs"]}

        recommendations = recommend_jobs(profile, jobs, top_n=len(jobs))
        ranked_grades = [grade_by_id[item.job.id] for item in recommendations]

        ndcgs.append(metrics.ndcg_at_k(ranked_grades, 5))
        precisions.append(metrics.precision_at_k(ranked_grades, 3, RELEVANT_GRADE))
        mrrs.append(metrics.reciprocal_rank(ranked_grades, RELEVANT_GRADE))
        hits.append(metrics.hit_rate_at_k(ranked_grades, 3, RELEVANT_GRADE))

    return SegmentReport(
        name="job_recommendation",
        metrics=_round(
            {
                "ndcg_at_5": metrics.macro_average(ndcgs),
                "precision_at_3": metrics.macro_average(precisions),
                "mrr": metrics.macro_average(mrrs),
                "hit_rate_at_3": metrics.macro_average(hits),
            }
        ),
        sample_size=len(ndcgs),
        notes=["includes the +5 location-fit bonus used in production"],
    )


def evaluate_smart_alerts(dataset: dict) -> SegmentReport:
    """Algorithm #5: does the score ≥ 70 delivery threshold pick what a
    reviewer would actually alert on (grade ≥ 2)?"""
    precisions: list[float] = []
    recalls: list[float] = []
    f1s: list[float] = []

    for scenario in dataset["recommendation_scenarios"]:
        profile = CandidateProfile(**scenario["candidate"])
        jobs = [JobProfile(**entry["job"]) for entry in scenario["jobs"]]
        grade_by_id = {entry["job"]["id"]: float(entry["human_grade"]) for entry in scenario["jobs"]}

        recommendations = recommend_jobs(profile, jobs, top_n=len(jobs))
        delivered = {item.job.id for item in recommendations if item.score >= ALERT_SCORE_THRESHOLD}
        worthy = {job_id for job_id, grade in grade_by_id.items() if grade >= RELEVANT_GRADE}

        precision, recall, f1 = metrics.precision_recall_f1(delivered, worthy)
        precisions.append(precision)
        recalls.append(recall)
        f1s.append(f1)

    return SegmentReport(
        name="smart_alerts",
        metrics=_round(
            {
                "precision": metrics.macro_average(precisions),
                "recall": metrics.macro_average(recalls),
                "f1": metrics.macro_average(f1s),
            }
        ),
        sample_size=len(precisions),
        notes=[f"delivery threshold score ≥ {ALERT_SCORE_THRESHOLD:g} (production value)"],
    )


def evaluate_fraud_screening(dataset: dict) -> SegmentReport:
    """Moderation: does rule-based screening flag what a reviewer labels scam?

    Predicted positive = risk score ≥ threshold. A false positive here
    means a legitimate posting is sent for human review — the safe
    direction of error (never auto-reject).
    """
    tp = fp = fn = tn = 0

    for case in dataset["fraud_cases"]:
        result = screen_posting(
            case["title"],
            case["description"],
            salary_min=case.get("salary_min"),
            salary_period=case.get("salary_period"),
            min_experience_years=case.get("min_experience_years", 0),
        )
        predicted = result.is_suspicious
        actual = case["human_label"] == "fraud"
        if predicted and actual:
            tp += 1
        elif predicted:
            fp += 1
        elif actual:
            fn += 1
        else:
            tn += 1

    precision = tp / (tp + fp) if tp + fp else 1.0
    recall = tp / (tp + fn) if tp + fn else 1.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return SegmentReport(
        name="fraud_screening",
        metrics=_round({"precision": precision, "recall": recall, "f1": f1}),
        sample_size=tp + fp + fn + tn,
        notes=[
            f"confusion: TP={tp} FP={fp} FN={fn} TN={tn}",
            "small hand-labeled sample; rules and labels co-developed — "
            "held-out validation is the upgrade path",
            "flags are for human review only; false positives are the "
            "intended error direction",
        ],
    )


def evaluate_duplicate_detection(dataset: dict) -> SegmentReport:
    """Moderation: pairwise similarity vs human duplicate labels."""
    tp = fp = fn = tn = 0

    for case in dataset["duplicate_cases"]:
        predicted, _score = is_duplicate(case["text_a"], case["text_b"])
        actual = case["human_label"] == "duplicate"
        if predicted and actual:
            tp += 1
        elif predicted:
            fp += 1
        elif actual:
            fn += 1
        else:
            tn += 1

    precision = tp / (tp + fp) if tp + fp else 1.0
    recall = tp / (tp + fn) if tp + fn else 1.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return SegmentReport(
        name="duplicate_detection",
        metrics=_round({"precision": precision, "recall": recall, "f1": f1}),
        sample_size=tp + fp + fn + tn,
        notes=[
            f"confusion: TP={tp} FP={fp} FN={fn} TN={tn}",
            "threshold 85 (production default); borderline pairs are "
            "surfaced for human confirmation, never merged automatically",
            "known miss: morphology variants (qualification vs qualified) "
            "score below threshold — light stemming or embeddings are the "
            "upgrade path",
        ],
    )


def run() -> EvaluationReport:
    dataset = load_dataset()
    segments = [
        evaluate_skill_matching(dataset),
        evaluate_match_decisions(dataset),
        evaluate_candidate_ranking(dataset),
        evaluate_job_recommendation(dataset),
        evaluate_smart_alerts(dataset),
        evaluate_fraud_screening(dataset),
        evaluate_duplicate_detection(dataset),
    ]
    counts = {
        "skill_cases": len(dataset["skill_cases"]),
        "ranking_scenarios": len(dataset["ranking_scenarios"]),
        "ranking_candidates": sum(
            len(s["candidates"]) for s in dataset["ranking_scenarios"]
        ),
        "recommendation_scenarios": len(dataset["recommendation_scenarios"]),
        "recommendation_jobs": sum(len(s["jobs"]) for s in dataset["recommendation_scenarios"]),
        "fraud_cases": len(dataset["fraud_cases"]),
        "duplicate_cases": len(dataset["duplicate_cases"]),
    }
    return EvaluationReport(
        dataset_meta=dataset["meta"],
        segments=segments,
        dataset_counts=counts,
    )


if __name__ == "__main__":
    report = run()
    for segment in report.segments:
        print(segment.name, segment.metrics)
    print("gates pass:", report.all_gates_pass())
