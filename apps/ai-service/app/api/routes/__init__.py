from fastapi import APIRouter

from app.api.routes import extract, match, moderation, rank, recommend, salary

# All AI endpoints are mounted under /ai (see app/main.py) and require the
# internal API key header (each route module enforces it).
router = APIRouter()
router.include_router(match.router)
router.include_router(rank.router)
router.include_router(recommend.router)
router.include_router(extract.router)
router.include_router(salary.router)
router.include_router(moderation.router)
