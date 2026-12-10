"""Regression gates for the algorithm evaluation (Phase 8).

The labeled dataset in app/evaluation/dataset.json encodes human
judgments; these tests freeze current algorithm quality so any change
that hurts measured quality fails CI. See
docs/testing/algorithm-evaluation.md for the generated report.
"""

from app.evaluation.evaluate import (
    GATES,
    evaluate_candidate_ranking,
    evaluate_duplicate_detection,
    evaluate_fraud_screening,
    evaluate_job_recommendation,
    evaluate_match_decisions,
    evaluate_skill_matching,
    evaluate_smart_alerts,
    load_dataset,
    run,
)


def test_dataset_is_sane():
    dataset = load_dataset()

    # Skill cases: human labels must be a subset of the required skills,
    # ids must be unique, and every case must offer a judgment.
    seen: set[str] = set()
    for case in dataset["skill_cases"]:
        assert case["id"] not in seen
        seen.add(case["id"])
        assert set(case["human_matched"]) <= set(case["required"])
        assert len(case["required"]) > 0

    # Graded scenarios: grades within 0-3, at least two candidates/jobs
    # (a ranking needs something to order), unique candidate/job ids.
    for scenario in dataset["ranking_scenarios"]:
        grades = [entry["human_grade"] for entry in scenario["candidates"]]
        assert len(scenario["candidates"]) >= 2
        assert all(0 <= grade <= 3 for grade in grades)
        assert len({entry["profile"]["id"] for entry in scenario["candidates"]}) == len(grades)

    for scenario in dataset["recommendation_scenarios"]:
        grades = [entry["human_grade"] for entry in scenario["jobs"]]
        assert len(scenario["jobs"]) >= 2
        assert all(0 <= grade <= 3 for grade in grades)
        assert len({entry["job"]["id"] for entry in scenario["jobs"]}) == len(grades)

    # The dataset must exercise both relevant and irrelevant judgments —
    # otherwise metrics like NDCG would be vacuous.
    ranking_grades = [
        entry["human_grade"]
        for scenario in dataset["ranking_scenarios"]
        for entry in scenario["candidates"]
    ]
    rec_grades = [
        entry["human_grade"]
        for scenario in dataset["recommendation_scenarios"]
        for entry in scenario["jobs"]
    ]
    all_grades = ranking_grades + rec_grades
    assert max(all_grades) == 3
    assert min(all_grades) == 0

    # Moderation cases: valid labels, unique ids, and both classes
    # present — an all-scam or all-legit sample would make P/R vacuous.
    fraud_labels = [case["human_label"] for case in dataset["fraud_cases"]]
    assert set(fraud_labels) <= {"fraud", "legit"}
    assert set(fraud_labels) == {"fraud", "legit"}
    assert len({case["id"] for case in dataset["fraud_cases"]}) == len(fraud_labels)

    dup_labels = [case["human_label"] for case in dataset["duplicate_cases"]]
    assert set(dup_labels) <= {"duplicate", "not_duplicate"}
    assert set(dup_labels) == {"duplicate", "not_duplicate"}
    assert len({case["id"] for case in dataset["duplicate_cases"]}) == len(dup_labels)
    assert all(case["text_a"] and case["text_b"] for case in dataset["duplicate_cases"])


def test_every_segment_produces_metrics():
    dataset = load_dataset()
    for segment in (
        evaluate_skill_matching(dataset),
        evaluate_match_decisions(dataset),
        evaluate_candidate_ranking(dataset),
        evaluate_job_recommendation(dataset),
        evaluate_smart_alerts(dataset),
        evaluate_fraud_screening(dataset),
        evaluate_duplicate_detection(dataset),
    ):
        assert segment.metrics, segment.name
        assert segment.sample_size > 0, segment.name
        for name, value in segment.metrics.items():
            assert 0.0 <= value <= 1.0, f"{segment.name}.{name}={value}"


def test_evaluation_is_deterministic():
    first, second = run().segment_metrics(), run().segment_metrics()
    assert first == second


def test_regression_gates_pass():
    """Every observed metric must stay at or above its frozen gate."""
    report = run()
    observed = report.segment_metrics()

    failures = [
        f"{segment}.{metric}: {observed.get(f'{segment}.{metric}', 0.0):.3f} < {gate:.2f}"
        for segment, gates in GATES.items()
        for metric, gate in gates.items()
        if observed.get(f"{segment}.{metric}", 0.0) < gate
    ]
    assert not failures, "algorithm quality regressed:\n" + "\n".join(failures)
