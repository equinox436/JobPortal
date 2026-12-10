"""Recruitment AI service — FastAPI application factory.

Internal-only service called by the Express backend. It performs matching,
ranking, recommendations, skill extraction, salary estimation, duplicate
detection and rule-based fraud screening. See README.md at the repository
root for the full architecture.
"""

from fastapi import FastAPI

from app.api.routes import router as api_router
from app.core.config import settings

app = FastAPI(
    title="Recruitment AI Service",
    version="0.1.0",
    description=(
        "Internal AI/ML endpoints: job-candidate matching, candidate ranking, "
        "job recommendations, skill extraction, salary estimation, duplicate "
        "detection and rule-based fraud screening. Scores are "
        "decision-support information only."
    ),
)

app.include_router(api_router, prefix="/ai")


@app.get("/health", tags=["ops"])
async def health() -> dict[str, str]:
    return {"status": "ok", "service": settings.service_name}
