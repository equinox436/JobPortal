from fastapi import Header, HTTPException

from app.core.config import settings


async def verify_internal_key(x_internal_api_key: str | None = Header(default=None)) -> None:
    """Reject any request that does not present the shared internal API key.

    Keeps FastAPI private: only Express (which holds INTERNAL_API_KEY) can
    call these endpoints. Never expose this service to the public internet
    without this check (and ideally network-level isolation as well).
    """
    if not settings.internal_api_key:
        return  # key disabled (local development)

    if x_internal_api_key != settings.internal_api_key:
        raise HTTPException(status_code=401, detail="Invalid or missing internal API key")
