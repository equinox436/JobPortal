from pydantic import BaseModel, Field

from app.schemas.common import CandidateProfile, JobProfile, MatchBreakdown, SkillMatch


class MatchRequest(BaseModel):
    job: JobProfile
    candidate: CandidateProfile


class MatchResponse(BaseModel):
    """Overall compatibility plus the inspectable criteria behind it."""

    score: float = Field(ge=0, le=100)
    skill_match: SkillMatch
    breakdown: MatchBreakdown
    explanation: str


class MatchCandidatesRequest(BaseModel):
    """Score a whole set of candidates against one job."""

    job: JobProfile
    candidates: list[CandidateProfile] = Field(default_factory=list)


class CandidateMatchItem(BaseModel):
    candidate_id: str | None = None
    score: float = Field(ge=0, le=100)
    skill_match: SkillMatch
    breakdown: MatchBreakdown
    explanation: str


class MatchCandidatesResponse(BaseModel):
    matches: list[CandidateMatchItem] = Field(default_factory=list)


class RankRequest(BaseModel):
    job: JobProfile
    candidates: list[CandidateProfile] = Field(default_factory=list)


class RankedCandidate(BaseModel):
    candidate_id: str | None = None
    rank: int = Field(ge=1)
    score: float = Field(ge=0, le=100)
    skill_match: SkillMatch
    breakdown: MatchBreakdown
    explanation: str


class RankResponse(BaseModel):
    ranked: list[RankedCandidate] = Field(default_factory=list)
