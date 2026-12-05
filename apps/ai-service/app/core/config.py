from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment configuration for the AI service (.env supported)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    service_name: str = "recruit-ai"
    # Shared secret expected in the X-Internal-API-Key header.
    # The AI service stays internal — Express is its only caller.
    internal_api_key: str = "change-me-in-production"
    log_level: str = "info"


settings = Settings()
