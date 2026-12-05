from fastapi import APIRouter, Depends

from app.algorithms.skill_matching import extract_skills
from app.core.security import verify_internal_key
from app.schemas.analysis import ExtractSkillsRequest, ExtractSkillsResponse, ExtractedSkill

router = APIRouter(dependencies=[Depends(verify_internal_key)])


@router.post("/extract-skills", response_model=ExtractSkillsResponse, tags=["extraction"])
def extract(request: ExtractSkillsRequest) -> ExtractSkillsResponse:
    """Find known skills in free text (resume or job description).

    Rule-based dictionary matching initially; NLP extraction (spaCy) comes
    in a later phase for skills missing from the dictionary.
    """
    found = extract_skills(request.text, request.known_skills, min_confidence=request.min_confidence)
    return ExtractSkillsResponse(skills=[ExtractedSkill(skill=skill, confidence=confidence) for skill, confidence in found])
