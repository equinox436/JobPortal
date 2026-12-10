from pydantic import BaseModel, Field


class FraudScreenRequest(BaseModel):
    """A job posting as sent by Express (Express owns the database)."""

    title: str = Field(min_length=1, max_length=300)
    description: str = Field(min_length=1, max_length=50_000)
    salary_min: int | None = Field(default=None, ge=0)
    salary_period: str = "month"  # hour | month | year
    min_experience_years: int = Field(default=0, ge=0)


class TriggeredRuleModel(BaseModel):
    id: str
    label: str
    weight: float = Field(ge=0)
    evidence: str


class FraudScreenResponse(BaseModel):
    risk_score: float = Field(ge=0, le=100)
    is_suspicious: bool
    threshold: float = Field(ge=0, le=100)
    triggered: list[TriggeredRuleModel] = Field(default_factory=list)
    explanation: str
    disclaimer: str = (
        "Rule-based decision-support for human review — a flag is never "
        "an automatic rejection."
    )


class DuplicateCheckRequest(BaseModel):
    """Texts to compare pairwise (e.g. a batch of job postings)."""

    texts: list[str] = Field(min_length=2, max_length=200)
    threshold: float = Field(default=85.0, ge=0, le=100)


class DuplicatePairModel(BaseModel):
    index_a: int = Field(ge=0)
    index_b: int = Field(ge=0)
    score: float = Field(ge=0, le=100)


class DuplicateCheckResponse(BaseModel):
    pairs: list[DuplicatePairModel] = Field(default_factory=list)
    threshold: float = Field(ge=0, le=100)
    compared: int = Field(ge=0, description="Number of pairwise comparisons made")
    method: str = "normalized token overlap + RapidFuzz ratio"
    disclaimer: str = (
        "Similarity is decision-support for human review — borderline "
        "pairs (near the threshold) should always be read by a person."
    )
