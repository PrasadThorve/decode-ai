import logging
from typing import Annotated

from app.config import settings
from app.llm import Explainer, ExplainerError, get_explainer
from app.schemas import Analysis, CodeRequest, ExplainResponse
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


@app.post("/explain", response_model=ExplainResponse)
async def explain(body: CodeRequest, explainer: ExplainerDep) -> ExplainResponse:

    analysis = analyze(body.code, body.language)

    try:
        explanation = await explainer.explain(body.code, analysis)
    except ExplainerError as error:
        logger.exception("Explain failed")  # full details in the server log, not in the response
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            "The AI model didn't respond. Please try again.",
        ) from error

    return ExplainResponse(explanation=explanation)