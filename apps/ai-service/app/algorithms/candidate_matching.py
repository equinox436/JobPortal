"""Candidate ↔ job matching (algorithm: find relevant candidates for a job).

Scores every supplied candidate against one job using the weighted
job-matching algorithm and returns them sorted by score (descending).
Express decides which candidates to send — this service never queries the
database itself.
"""

from dataclasses import dataclass

from app.algorithms.job_matching import JobMatchResult, match_job_to_candidate
from app.schemas.common import CandidateProfile, JobProfile


@dataclass
class CandidateMatch:
    candidate: CandidateProfile
    result: JobMatchResult


def match_candidates_to_job(
    job: JobProfile,
    candidates: list[CandidateProfile],
) -> list[CandidateMatch]:
    """Score and sort candidates for a job (best match first)."""
    matches = [
        CandidateMatch(candidate=candidate, result=match_job_to_candidate(job, candidate))
        for candidate in candidates
    ]
    matches.sort(key=lambda m: (m.result.score, m.candidate.experience_years), reverse=True)
    return matches
