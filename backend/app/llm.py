import logging
from functools import lru_cache
from typing import Protocol

import openai
from langsmith.wrappers import wrap_openai

from app.config import settings
from app.prompts import SYSTEM_PROMPT, build_user_prompt
from app.schemas import Analysis

logger = logging.getLogger("decode")


class ExplainerError(Exception):
    """The model failed or returned nothing usable."""


class Explainer(Protocol):
    async def explain(self, code: str, analysis: Analysis) -> str: ...


class OpenAIExplainer:
    def __init__(self) -> None:
        # One client for the whole app: it reuses connections between requests.
        # wrap_openai sends every call to LangSmith when LANGSMITH_TRACING=true, and does nothing otherwise.
        self._client = wrap_openai(openai.AsyncOpenAI(api_key=settings.openai_api_key, timeout=30, max_retries=2))

    async def explain(self, code: str, analysis: Analysis) -> str:
        options = {}
        if settings.openai_reasoning_effort:
            options["reasoning"] = {"effort": settings.openai_reasoning_effort}

        try:
            response = await self._client.responses.create(
                model=settings.openai_model,
                instructions=SYSTEM_PROMPT,
                input=build_user_prompt(code, analysis),
                **options,
                # Shown on the trace in LangSmith, so you can filter runs. Not sent to OpenAI.
                langsmith_extra={
                    "metadata": {
                        "language": analysis.language,
                        "code_chars": len(code),
                        "blocks": len(analysis.blocks),
                        "syntax_errors": len(analysis.syntax_errors),
                    }
                },
            )
        except openai.APIError as error:
            raise ExplainerError("OpenAI request failed") from error

        text = response.output_text.strip()
        if not text:
            raise ExplainerError("OpenAI returned an empty answer")
        return text


@lru_cache
def get_explainer() -> Explainer:
    """FastAPI dependency: one shared explainer for the whole app."""
    return OpenAIExplainer()