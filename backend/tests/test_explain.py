"""Phase 3: key parts. A fake explainer stands in for OpenAI, so these tests are fast and free."""

import logging

from app.key_parts import attach_notes
from app.llm import get_explainer
from app.main import app
from app.prompts import format_facts
from app.complexity import NOT_BIG_O, check_complexity
from app.schemas import Analysis, BlockNote, Complexity, LLMExplanation
from app.syntax_parser import analyze
from fastapi.testclient import TestClient

NESTED_LOOPS = """\
def pairs(xs):
    out = []
    for a in xs:
        for b in xs:
            out.append((a, b))
    return out
"""

QUADRATIC = Complexity(
    detectable=True, time="O(n²)", space="O(n²)", reason="n = len(xs); pairs every item with every item."
)


class FakeExplainer:
    def __init__(self, result: LLMExplanation) -> None:
        self.result = result

    async def explain(self, code: str, analysis: Analysis) -> LLMExplanation:
        return self.result


def explain_with(result: LLMExplanation, code: str = NESTED_LOOPS) -> dict:
    app.dependency_overrides[get_explainer] = lambda: FakeExplainer(result)
    try:
        response = TestClient(app).post("/explain", json={"language": "python", "code": code})
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200, response.text
    return response.json()


def test_facts_show_block_ids():
    facts = format_facts(analyze(NESTED_LOOPS, "python"))
    assert "- [b1] Function `pairs`: lines 1-6" in facts
    assert "- [b3] Loop: lines 4-5, nesting depth 2" in facts


def test_explain_returns_every_block_with_its_note():
    body = explain_with(
        LLMExplanation(
            summary="  Builds every pair.  ",
            block_notes=[BlockNote(block_id="b3", note="Pairs each item with every item.")],
            complexity=QUADRATIC,
        )
    )

    assert body["explanation"] == "Builds every pair."
    assert body["complexity"] == QUADRATIC.model_dump()
    parts = body["key_parts"]
    assert [(p["id"], p["kind"]) for p in parts] == [("b1", "function"), ("b2", "loop"), ("b3", "loop")]
    assert parts[2]["start_line"] == 4 and parts[2]["end_line"] == 5 and parts[2]["loop_depth"] == 2
    assert parts[2]["note"] == "Pairs each item with every item."
    assert parts[0]["note"] is None  # the model wrote no note for b1


def test_unknown_ids_are_dropped_and_logged(caplog):
    analysis = analyze(NESTED_LOOPS, "python")
    notes = [
        BlockNote(block_id="b99", note="Made up."),  # not a parser block: dropped
        BlockNote(block_id="[b1]", note="  First note.  "),  # brackets and spaces are tolerated
        BlockNote(block_id="b1", note="Second note."),  # only the first note per id is kept
        BlockNote(block_id="b2", note="x" * 500),  # cut to 200 characters
    ]

    with caplog.at_level(logging.WARNING, logger="decode"):
        parts = attach_notes(analysis, notes)

    assert [p.id for p in parts] == ["b1", "b2", "b3"]  # every parser block, nothing invented
    assert parts[0].note == "First note."
    assert len(parts[1].note) == 200
    assert parts[2].note is None
    assert "b99" in caplog.text


# ---------- Phase 5: complexity format check ----------


def test_big_o_answer_passes_through_unchanged():
    assert check_complexity(QUADRATIC) == QUADRATIC


def test_answer_not_in_big_o_becomes_not_detectable():
    vague = Complexity(detectable=True, time="quadratic", space="O(1)", reason="Two loops.")
    assert check_complexity(vague) == Complexity(detectable=False, time=None, space=None, reason=NOT_BIG_O)


def test_not_detectable_clears_time_and_space():
    unknown = Complexity(detectable=False, time="O(n)", space=None, reason=" fetch_rows() isn't in the snippet. ")
    assert check_complexity(unknown) == Complexity(
        detectable=False, time=None, space=None, reason="fetch_rows() isn't in the snippet."
    )
