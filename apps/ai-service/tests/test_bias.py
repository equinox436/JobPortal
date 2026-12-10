"""Bias guards for scoring (requirements §10: no sensitive personal
attributes in ranking; recommendations must be explainable).

Two layers of protection are asserted here:

1. Schema level — the scoring input models contain no protected attributes,
   so Express cannot forward one even by accident.
2. Behaviour level — even if a caller passes protected attributes as extra
   fields, Pydantic drops them and the score is byte-identical.

If someone adds a protected field to a scoring schema (or starts reading
one), these tests fail.
"""

from app.algorithms.candidate_ranking import rank_candidates
from app.algorithms.job_matching import match_job_to_candidate
from app.algorithms.job_recommendation import recommend_jobs
from app.schemas.common import CandidateProfile, JobProfile

# Attributes that must never influence a score or a rank.
PROTECTED_ATTRIBUTES = {
    "gender",
    "sex",
    "age",
    "date_of_birth",
    "nationality",
    "ethnicity",
    "religion",
    "marital_status",
    "disability",
    "photo",
    "name",
    "email",
    "phone",
    "address",
}

JOB = JobProfile(
    id="job-1",
    title="Backend Engineer",
    required_skills=["Python", "Django", "PostgreSQL"],
    min_experience_years=3,
    required_education="bachelor",
    location="Kathmandu",
)

BASE_CANDIDATE = {
    "id": "cand-1",
    "skills": ["Python", "Django", "PostgreSQL"],
    "experience_years": 5,
    "education": "bachelor",
    "preferred_locations": ["Kathmandu"],
    "desired_titles": ["Backend Engineer"],
}


def test_scoring_schemas_exclude_protected_attributes():
    candidate_fields = set(CandidateProfile.model_fields)
    job_fields = set(JobProfile.model_fields)
    assert not candidate_fields & PROTECTED_ATTRIBUTES
    assert not job_fields & PROTECTED_ATTRIBUTES


def test_scores_ignore_protected_attributes():
    """Two candidates identical in job-relevant fields score identically,
    regardless of what protected attributes the caller smuggles in."""
    plain = CandidateProfile(**BASE_CANDIDATE)
    with_extras = CandidateProfile(
        **BASE_CANDIDATE,
        gender="female",
        age=29,
        nationality="Nepali",
        religion="secular",
        marital_status="married",
        name="Sita Sharma",
        email="sita@example.com",
        phone="+977-9800000000",
    )

    plain_score = match_job_to_candidate(JOB, plain).score
    extra_score = match_job_to_candidate(JOB, with_extras).score
    assert plain_score == extra_score


def test_ranking_order_ignores_protected_attributes():
    a = CandidateProfile(**{**BASE_CANDIDATE, "id": "cand-a", "experience_years": 5})
    b = CandidateProfile(**{**BASE_CANDIDATE, "id": "cand-b", "experience_years": 2})
    # Protected attributes attached to the senior candidate must not move it.
    b_with_extras = CandidateProfile(
        **{**BASE_CANDIDATE, "id": "cand-b", "experience_years": 2},
        gender="female",
        age=22,
        nationality="Nepali",
    )

    baseline = rank_candidates(JOB, [a, b])
    biased = rank_candidates(JOB, [a, b_with_extras])
    assert [r.candidate.id for r in baseline] == [r.candidate.id for r in biased]
    assert [r.result.score for r in baseline] == [r.result.score for r in biased]


def test_recommendations_ignore_protected_attributes():
    jobs = [
        JobProfile(id="j1", title="Backend Engineer", required_skills=["Python"]),
        JobProfile(id="j2", title="Data Analyst", required_skills=["SQL"]),
    ]
    plain = CandidateProfile(**BASE_CANDIDATE)
    with_extras = CandidateProfile(**BASE_CANDIDATE, gender="male", age=41)

    baseline = recommend_jobs(plain, jobs)
    biased = recommend_jobs(with_extras, jobs)
    assert [r.job.id for r in baseline] == [r.job.id for r in biased]
    assert [r.score for r in baseline] == [r.score for r in biased]


def test_breakdown_exposes_every_scoring_criterion():
    """Explainability: the breakdown must expose all three criteria so both
    sides can inspect *why* a score was produced."""
    result = match_job_to_candidate(JOB, CandidateProfile(**BASE_CANDIDATE))
    assert set(result.breakdown) == {"skills", "experience", "education"}
    assert result.explanation
