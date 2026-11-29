from pathlib import Path

from dotenv import load_dotenv
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BACKEND_DIR / ".env"

load_dotenv(ENV_FILE)

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    openai_api_key: str
    openai_model: str = "gpt-6.2-sol"
    openai_reasoning_effort: str | None = "low"
    # Optimising needs more thinking than explaining.
    openai_optimize_reasoning_effort: str | None = "medium"

    # LLM calls allowed per IP per minute (protects your OpenAI bill once the API is public).
    rate_limit_per_minute: int = 10

    @field_validator("openai_reasoning_effort", "openai_optimize_reasoning_effort", mode="before")
    @classmethod
    def empty_means_none(cls, value: str | None) -> str | None:
        return value or None


settings = Settings()