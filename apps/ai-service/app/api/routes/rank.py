from fastapi import APIRouter, Depends

from app.algorithms.candidate_ranking import rank_candidates
from app.core.security import verify_internal_key
from app.schemas.match import RankRequest, RankResponse, RankedCandidate
from app.services.converters import to_match_parts

router = APIRouter(dependencies=[Depends(verify_internal_key)])


@router.post("/rank/candidates", response_model=RankResponse, tags=["ranking"])
def rank(request: RankRequest) -> RankResponse:
    """Rank applicants for a job (score first, deterministic tie-breaks).

    Decision-support only: every item exposes its breakdown and explanation,
    and hiring decisions remain with the employer.
    """
    ranked: list[RankedCandidate] = []
    for item in rank_candidates(request.job, request.candidates):
        skill_match, breakdown = to_match_parts(item.result)
        ranked.append(
            RankedCandidate(
                candidate_id=item.candidate.id,
                rank=item.rank,
                score=item.result.score,
                skill_match=skill_match,
                breakdown=breakdown,
                explanation=item.result.explanation,
            )
        )
    return RankResponse(ranked=ranked)
