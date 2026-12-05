from fastapi import APIRouter, Depends

from app.algorithms.candidate_matching import match_candidates_to_job
from app.algorithms.job_matching import match_job_to_candidate
from app.core.security import verify_internal_key
from app.schemas.match import (
    CandidateMatchItem,
    MatchCandidatesRequest,
    MatchCandidatesResponse,
    MatchRequest,
    MatchResponse,
)
from app.services.converters import to_match_parts

router = APIRouter(dependencies=[Depends(verify_internal_key)])


@router.post("/match/jobs", response_model=MatchResponse, tags=["matching"])
def match_job(request: MatchRequest) -> MatchResponse:
    """Score one job against one candidate (weighted, explainable)."""
    result = match_job_to_candidate(request.job, request.candidate)
    skill_match, breakdown = to_match_parts(result)
    return MatchResponse(score=result.score, skill_match=skill_match, breakdown=breakdown, explanation=result.explanation)


@router.post("/match/candidates", response_model=MatchCandidatesResponse, tags=["matching"])
def match_candidates(request: MatchCandidatesRequest) -> MatchCandidatesResponse:
    """Score a set of candidates against one job, best match first."""
    matches = match_candidates_to_job(request.job, request.candidates)

    items: list[CandidateMatchItem] = []
    for match in matches:
        skill_match, breakdown = to_match_parts(match.result)
        items.append(
            CandidateMatchItem(
                candidate_id=match.candidate.id,
                score=match.result.score,
                skill_match=skill_match,
                breakdown=breakdown,
                explanation=match.result.explanation,
            )
        )
    return MatchCandidatesResponse(matches=items)
