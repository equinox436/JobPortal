from pydantic import BaseModel, Field


class ExtractSkillsRequest(BaseModel):
    """Free text (resume or job description) plus the platform skill
    dictionary — Express owns the database, so it sends the dictionary."""

    text: str = Field(min_length=1, max_length=100_000)
    known_skills: list[str] = Field(default_factory=list)
    min_confidence: int = Field(default=90, ge=0, le=100)


class ExtractedSkill(BaseModel):
    skill: str
    confidence: float = Field(ge=0, le=100)


class ExtractSkillsResponse(BaseModel):
    skills: list[ExtractedSkill] = Field(default_factory=list)


class SalaryHistoryEntry(BaseModel):
    """A comparable historical salary record (from platform data)."""

    salary: float = Field(gt=0)
    skills: list[str] = Field(default_factory=list)
    experience_years: int = Field(default=0, ge=0)
    location: str | None = None


class SalaryEstimateRequest(BaseModel):
    skills: list[str] = Field(default_factory=list)
    experience_years: int = Field(default=0, ge=0)
    location: str | None = None
    history: list[SalaryHistoryEntry] = Field(default_factory=list)
    currency: str = "NPR"
    period: str = "month"


class SalaryEstimateResponse(BaseModel):
    min: float
    median: float
    max: float
    currency: str
    period: str
    sample_size: int = Field(ge=0)
    method: str
    disclaimer: str = (
        "Statistical estimate for guidance only — not a guarantee of any offer amount."
    )
