from pydantic import BaseModel, Field

from app.schemas.common import CandidateProfile, JobProfile, SkillMatch


class RecommendJobsRequest(BaseModel):
    candidate: CandidateProfile
    jobs: list[JobProfile] = Field(default_factory=list)
    top_n: int = Field(default=10, ge=1, le=100)


class RecommendedJob(BaseModel):
    job_id: str | None = None
    score: float = Field(ge=0, le=100)
    skill_match: SkillMatch
    explanation: str


class RecommendJobsResponse(BaseModel):
    recommendations: list[RecommendedJob] = Field(default_factory=list)
