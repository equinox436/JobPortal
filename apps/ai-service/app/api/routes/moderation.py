from fastapi import APIRouter, Depends

from app.algorithms.duplicate_detection import find_duplicate_pairs
from app.algorithms.fraud_detection import SUSPICION_THRESHOLD, screen_posting
from app.core.security import verify_internal_key
from app.schemas.moderation import (
    DuplicateCheckRequest,
    DuplicateCheckResponse,
    DuplicatePairModel,
    FraudScreenRequest,
    FraudScreenResponse,
    TriggeredRuleModel,
)

router = APIRouter(dependencies=[Depends(verify_internal_key)])


@router.post("/screen-job", response_model=FraudScreenResponse, tags=["moderation"])
def screen_job(request: FraudScreenRequest) -> FraudScreenResponse:
    """Rule-based scam screening for one job posting (decision-support).

    Flags classic fraud patterns — payment requests, guaranteed-income
    claims, salary anomalies, off-platform contact, urgency pressure —
    for HUMAN review. A flag never rejects a posting automatically.
    """
    result = screen_posting(
        request.title,
        request.description,
        salary_min=request.salary_min,
        salary_period=request.salary_period,
        min_experience_years=request.min_experience_years,
    )
    return FraudScreenResponse(
        risk_score=result.risk_score,
        is_suspicious=result.is_suspicious,
        threshold=SUSPICION_THRESHOLD,
        triggered=[
            TriggeredRuleModel(
                id=item.id, label=item.label, weight=item.weight, evidence=item.evidence
            )
            for item in result.triggered
        ],
        explanation=result.explanation,
    )


@router.post("/detect-duplicates", response_model=DuplicateCheckResponse, tags=["moderation"])
def detect_duplicates(request: DuplicateCheckRequest) -> DuplicateCheckResponse:
    """Pairwise duplicate detection over a batch of texts (decision-support).

    Returns every pair scoring at or above the threshold, best-first.
    Borderline pairs should always be confirmed by a person.
    """
    pairs = find_duplicate_pairs(request.texts, threshold=request.threshold)
    return DuplicateCheckResponse(
        pairs=[
            DuplicatePairModel(index_a=a, index_b=b, score=score)
            for a, b, score in sorted(pairs, key=lambda item: item[2], reverse=True)
        ],
        threshold=request.threshold,
        compared=len(request.texts) * (len(request.texts) - 1) // 2,
    )
