
from app.llm import get_explainer
from app.main import app
from app.schemas import Analysis, LLMOptimization
from fastapi.testclient import TestClient

ORIGINAL = """\
def common(a, b):
    out = []
    for x in a:
        for y in b:
            if x == y:
                out.append(x)
    return out
"""

BETTER = """\
def common(a, b):
    seen = set(b)
    return [x for x in a if x in seen]
"""


class ScriptedModel:
    """Returns the given answers in order, and remembers what each call was told."""

    def __init__(self, *answers: LLMOptimization) -> None:
        self.answers = list(answers)
        self.problems_seen: list[list[str] | None] = []

    async def optimize(self, code: str, analysis: Analysis, problems: list[str] | None = None) -> LLMOptimization:
        self.problems_seen.append(problems)
        return self.answers.pop(0)


def optimize_with(model: ScriptedModel, code: str = ORIGINAL):
    app.dependency_overrides[get_explainer] = lambda: model
    try:
        return TestClient(app).post("/optimize", json={"language": "python", "code": code})
    finally:
        app.dependency_overrides.clear()


def answer(code: str, changes: list[str] | None = None, already_optimal: bool = False) -> LLMOptimization:
    return LLMOptimization(already_optimal=already_optimal, optimized_code=code, changes=changes or [])


def test_valid_suggestion_is_returned():
    model = ScriptedModel(answer(BETTER, ["Used a set for O(1) lookups instead of a nested loop."]))
    response = optimize_with(model)

    assert response.status_code == 200
    body = response.json()
    assert body["already_optimal"] is False
    assert body["optimized_code"] == BETTER.rstrip()
    assert body["changes"] == ["Used a set for O(1) lookups instead of a nested loop."]
    assert model.problems_seen == [None]  # accepted on the first try


def test_markdown_fences_are_stripped():
    response = optimize_with(ScriptedModel(answer(f"```python\n{BETTER}```", ["Used a set."])))
    assert response.json()["optimized_code"] == BETTER.rstrip()


def test_already_optimal_returns_the_original_unchanged():
    model = ScriptedModel(answer("def something_else(): pass", ["Made up."], already_optimal=True))
    body = optimize_with(model).json()
    assert body == {"already_optimal": True, "optimized_code": ORIGINAL.rstrip(), "changes": []}


def test_same_code_counts_as_already_optimal():
    body = optimize_with(ScriptedModel(answer(ORIGINAL, ["Nothing really."]))).json()
    assert body["already_optimal"] is True and body["changes"] == []


def test_invalid_code_is_retried_with_the_problems():
    broken = "def common(a, b):\n    return [x for x in a if x in set(b)\n"  # missing "]"
    model = ScriptedModel(answer(broken, ["Oops."]), answer(BETTER, ["Used a set."]))
    response = optimize_with(model)

    assert response.status_code == 200
    assert response.json()["optimized_code"] == BETTER.rstrip()
    assert model.problems_seen[0] is None
    assert "syntax errors" in model.problems_seen[1][0]  # the retry was told what went wrong


def test_renamed_function_is_rejected_after_retry():
    renamed = "def intersect(a, b):\n    return [x for x in a if x in set(b)]\n"
    model = ScriptedModel(answer(renamed, ["Renamed."]), answer(renamed, ["Renamed."]))
    response = optimize_with(model)

    assert response.status_code == 502
    assert response.json()["detail"] == "The AI's suggestion wasn't valid code. Please try again."
    assert "missing: common" in model.problems_seen[1][0]


def test_methods_count_through_their_class():
    original = "class Cart:\n    def total(self):\n        return 1\n"
    # The method was renamed, but the top-level class is kept: accepted (methods aren't checked).
    changed = "class Cart:\n    def total_price(self):\n        return 1\n"
    response = optimize_with(ScriptedModel(answer(changed, ["Renamed a method."])), code=original)
    assert response.status_code == 200
