import logging
from functools import lru_cache
from typing import Protocol

import openai
from langsmith.wrappers import wrap_openai
from pydantic import ValidationError

from app.config import settings
from app.prompts import OPTIMIZE_SYSTEM_PROMPT, SYSTEM_PROMPT, build_user_prompt
from app.schemas import Analysis, LLMExplanation, LLMOptimization

logger = logging.getLogger("decode")


class ExplainerError(Exception):
    """The model failed or returned nothing usable."""


class Explainer(Protocol):
    async def explain(self, code: str, analysis: Analysis) -> LLMExplanation: ...

    async def optimize(
        self, code: str, analysis: Analysis, problems: list[str] | None = None
    ) -> LLMOptimization: ...


class OpenAIExplainer:
    def __init__(self) -> None:
        self._client = wrap_openai(openai.AsyncOpenAI(api_key=settings.openai_api_key, timeout=30, max_retries=2))

    async def explain(self, code: str, analysis: Analysis) -> LLMExplanation:
        try:
            response = await self._client.responses.parse(
                model=settings.openai_model,
                instructions=SYSTEM_PROMPT,
                input=build_user_prompt(code, analysis),
                text_format=LLMExplanation,
                **_reasoning(settings.openai_reasoning_effort),
                langsmith_extra={"metadata": _metadata("explain", code, analysis)},
            )
        except openai.APIError as error:
            raise ExplainerError("OpenAI request failed") from error
        except ValidationError as error:  # the answer didn't fit the LLMExplanation shape
            raise ExplainerError("OpenAI returned an answer in the wrong shape") from error

        result = response.output_parsed  # None if the model refused or gave no answer
        if result is None or not result.summary.strip():
            raise ExplainerError("OpenAI returned an empty answer")
        return result

    async def optimize(
        self, code: str, analysis: Analysis, problems: list[str] | None = None
    ) -> LLMOptimization:
        """Asks for an improved version. `problems` are from a rejected first try, for the retry."""
        prompt = build_user_prompt(code, analysis, task="Optimise")
        if problems:
            prompt += "\n\nYour previous answer had these problems. Fix them:\n" + "\n".join(
                f"- {problem}" for problem in problems
            )

        try:
            response = await self._client.responses.parse(
                model=settings.openai_model,
                instructions=OPTIMIZE_SYSTEM_PROMPT,
                input=prompt,
                text_format=LLMOptimization,
                **_reasoning(settings.openai_optimize_reasoning_effort),
                # Writing code takes longer than explaining it. Set per request (not with
                # with_options) so the LangSmith wrapper still traces the call.
                timeout=90,
                langsmith_extra={"metadata": {**_metadata("optimize", code, analysis), "retry": bool(problems)}},
            )
        except openai.APIError as error:
            raise ExplainerError("OpenAI request failed") from error
        except ValidationError as error:
            raise ExplainerError("OpenAI returned an answer in the wrong shape") from error

        result = response.output_parsed
        if result is None:
            raise ExplainerError("OpenAI returned an empty answer")
        return result


def _reasoning(effort: str | None) -> dict:
    """The reasoning option, or nothing for models that don't support it."""
    return {"reasoning": {"effort": effort}} if effort else {}


def _metadata(task: str, code: str, analysis: Analysis) -> dict:
    """Shown on the trace in LangSmith, so you can filter runs. Not sent to OpenAI."""
    return {
        "task": task,
        "language": analysis.language,
        "code_chars": len(code),
        "blocks": len(analysis.blocks),
        "syntax_errors": len(analysis.syntax_errors),
    }


@lru_cache
def get_explainer() -> Explainer:
    """FastAPI dependency: one shared explainer for the whole app."""
    return OpenAIExplainer()