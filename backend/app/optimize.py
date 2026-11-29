import re

from app.schemas import Analysis, CodeBlock, Language, LLMOptimization, OptimizeResponse
from app.syntax_parser import analyze

MAX_CHANGES = 6

# ```python\n ... \n```  (the prompt says no fences, but models sometimes add them anyway)
_FENCE = re.compile(r"^\s*```[\w+-]*[ \t]*\n(?P<code>.*?)\n?```\s*$", re.DOTALL)


def validate_optimization(
    original_code: str, original_analysis: Analysis, result: LLMOptimization
) -> tuple[OptimizeResponse, list[str]]:
    """The cleaned-up answer, plus a list of problems. No problems means it is safe to show."""
    changes = [change.strip() for change in result.changes if change.strip()][:MAX_CHANGES]
    original = original_code.rstrip()
    optimized = _strip_fences(result.optimized_code).rstrip()

    # "Already optimal", or the model returned the same code: show the original, with no changes.
    if result.already_optimal or optimized == original:
        return OptimizeResponse(already_optimal=True, optimized_code=original, changes=[]), []

    response = OptimizeResponse(already_optimal=False, optimized_code=optimized, changes=changes)
    return response, _problems(optimized, original_analysis)


def _problems(optimized: str, original_analysis: Analysis) -> list[str]:
    if not optimized.strip():
        return ["optimized_code was empty"]

    language: Language = original_analysis.language
    new_analysis = analyze(optimized, language)
    problems = []

    if new_analysis.syntax_errors:
        lines = ", ".join(str(line) for line in new_analysis.syntax_errors)
        problems.append(f"the optimised code has syntax errors on line(s) {lines}")

    missing = sorted(_top_level_names(original_analysis.blocks) - _top_level_names(new_analysis.blocks))
    if missing:
        problems.append(f"these top-level functions or classes are missing: {', '.join(missing)}")

    return problems


def _top_level_names(blocks: list[CodeBlock]) -> set[str]:
    """Names of functions and classes that aren't inside another function or class.

    Methods are covered by their class: if the class is kept, so is its place in the code.
    """
    definitions = [block for block in blocks if block.kind in ("function", "class")]
    return {
        block.name
        for block in definitions
        if block.name and not any(_contains(outer, block) for outer in definitions)
    }


def _contains(outer: CodeBlock, inner: CodeBlock) -> bool:
    same_span = (outer.start_line, outer.end_line) == (inner.start_line, inner.end_line)
    return (
        outer.id != inner.id
        and not same_span
        and outer.start_line <= inner.start_line
        and inner.end_line <= outer.end_line
    )


def _strip_fences(code: str) -> str:
    match = _FENCE.match(code)
    return match.group("code") if match else code
