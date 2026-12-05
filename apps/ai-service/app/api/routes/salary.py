from fastapi import APIRouter, Depends

from app.algorithms.salary_estimation import estimate_salary
from app.core.security import verify_internal_key
from app.schemas.analysis import SalaryEstimateRequest, SalaryEstimateResponse

router = APIRouter(dependencies=[Depends(verify_internal_key)])


@router.post("/estimate-salary", response_model=SalaryEstimateResponse, tags=["analysis"])
def estimate(request: SalaryEstimateRequest) -> SalaryEstimateResponse:
    """Percentile-based salary estimate from comparable historical records."""
    return estimate_salary(request)
