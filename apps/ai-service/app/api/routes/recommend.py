from fastapi import APIRouter, Depends

from app.algorithms.job_recommendation import recommend_jobs
from app.core.security import verify_internal_key
from app.schemas.recommendation import RecommendJobsRequest, RecommendJobsResponse, RecommendedJob
from app.services.converters import to_skill_match

router = APIRouter(dependencies=[Depends(verify_internal_key)])


@router.post("/recommend/jobs", response_model=RecommendJobsResponse, tags=["recommendations"])
def recommend(request: RecommendJobsRequest) -> RecommendJobsResponse:
    """Content-based job recommendations for a candidate profile."""
    recommendations = [
        RecommendedJob(
            job_id=item.job.id,
            score=item.score,
            skill_match=to_skill_match(item.result.skill_match),
            explanation=item.result.explanation,
        )
        for item in recommend_jobs(request.candidate, request.jobs, top_n=request.top_n)
    ]
    return RecommendJobsResponse(recommendations=recommendations)
