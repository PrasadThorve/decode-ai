import logging
from typing import Annotated

from app.complexity import check_complexity
from app.config import settings
from app.key_parts import attach_notes
from app.llm import Explainer, ExplainerError, get_explainer
from app.optimize import validate_optimization
from app.rate_limit import rate_limit
from app.schemas import Analysis, CodeRequest, ExplainResponse, OptimizeResponse
from app.syntax_parser import analyze
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

logger = logging.getLogger("decode")

app = FastAPI(
    title="Decode API",
    description="Explains Python and JavaScript code in plain English.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

ExplainerDep = Annotated[Explainer, Depends(get_explainer)]


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/analyze", response_model=Analysis)
def analyze_code(body: CodeRequest) -> Analysis:
    """Only the syntax parsing, no LLM. Handy for checking what the model will be told."""
    return analyze(body.code, body.language)


@app.post("/explain", response_model=ExplainResponse, dependencies=[Depends(rate_limit)])
async def explain(body: CodeRequest, explainer: ExplainerDep) -> ExplainResponse:
    analysis = analyze(body.code, body.language)

    try:
        result = await explainer.explain(body.code, analysis)
    except ExplainerError as error:
        logger.exception("Explain failed")  # full details in the server log, not in the response
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            "The AI model didn't respond. Please try again.",
        ) from error

    # 3. Join them: every parser block, with the model's note if it wrote one for that id.
    return ExplainResponse(
        explanation=result.summary.strip(),
        key_parts=attach_notes(analysis, result.block_notes),
        complexity=check_complexity(result.complexity),
    )


@app.post("/optimize", response_model=OptimizeResponse, dependencies=[Depends(rate_limit)])
async def optimize(body: CodeRequest, explainer: ExplainerDep) -> OptimizeResponse:
    """Asks the AI for a better version of the code, and checks it with the parser before returning it."""
    analysis = analyze(body.code, body.language)

    problems: list[str] | None = None
    for _attempt in range(2):  # one retry: the second try is told what was wrong with the first
        try:
            result = await explainer.optimize(body.code, analysis, problems)
        except ExplainerError as error:
            logger.exception("Optimize failed")
            raise HTTPException(
                status.HTTP_502_BAD_GATEWAY,
                "The AI model didn't respond. Please try again.",
            ) from error

        response, problems = validate_optimization(body.code, analysis, result)
        if not problems:
            return response
        logger.warning("Rejected an optimisation: %s", "; ".join(problems))

    raise HTTPException(
        status.HTTP_502_BAD_GATEWAY,
        "The AI's suggestion wasn't valid code. Please try again.",
    )