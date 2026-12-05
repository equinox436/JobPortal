from pydantic import BaseModel, Field


class SkillMatch(BaseModel):
    """Result of comparing a job's required skills with a candidate's skills."""

    score: float = Field(ge=0, le=100, description="0-100 percentage")
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)


class MatchBreakdown(BaseModel):
    """Per-criterion scores. Exposed so both sides can inspect *why* a score
    was produced — scores are decision-support, never a hiring verdict."""

    skills: float = Field(ge=0, le=100)
    experience: float = Field(ge=0, le=100)
    education: float = Field(ge=0, le=100)


class JobProfile(BaseModel):
    """Job data as sent by Express (Express owns the database)."""

    id: str | None = None
    title: str = ""
    required_skills: list[str] = Field(default_factory=list)
    min_experience_years: int = Field(default=0, ge=0)
    required_education: str | None = None  # e.g. "bachelor" — see algorithms.job_matching
    location: str | None = None
    remote_ok: bool = False


class CandidateProfile(BaseModel):
    id: str | None = None
    skills: list[str] = Field(default_factory=list)
    experience_years: int = Field(default=0, ge=0)
    education: str | None = None
    preferred_locations: list[str] = Field(default_factory=list)
    desired_titles: list[str] = Field(default_factory=list)
