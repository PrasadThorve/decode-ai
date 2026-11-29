from typing import Literal

from pydantic import BaseModel, Field, field_validator

Language = Literal["python", "javascript"]

# About 300 lines.
MAX_CODE_CHARS = 10_000


class CodeRequest(BaseModel):
    language: Language
    code: str = Field(max_length=MAX_CODE_CHARS)

    @field_validator("code")
    @classmethod
    def not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Code must not be empty")
        return value


BlockKind = Literal["function", "class", "loop", "branch", "try"]


class CodeBlock(BaseModel):
    """One key part of the code, found by the parser."""

    id: str  # "b1", "b2", ... in source order
    kind: BlockKind
    name: str | None = None  # function/class name, or e.g. ".map()" for a loop
    start_line: int  # 1-based, like an editor
    end_line: int
    loop_depth: int | None = None  # loops only: 1 = top-level loop, 2 = loop inside a loop, ...


class Analysis(BaseModel):
    language: Language
    line_count: int
    syntax_errors: list[int]  # line numbers where the parser hit invalid code
    blocks: list[CodeBlock]
    max_loop_depth: int
    recursive_functions: list[str]


class BlockNote(BaseModel):
    block_id: str = Field(description='A block id from the parser facts, like "b3".')
    note: str = Field(description="What this block does, in under 15 words.")


class Complexity(BaseModel):
    detectable: bool = Field(description="False if it can't honestly be worked out from this snippet.")
    time: str | None = Field(description='Time complexity in Big-O, like "O(n²)". Null when not detectable.')
    space: str | None = Field(description='Extra space in Big-O, like "O(1)". Null when not detectable.')
    reason: str = Field(
        description='One sentence under 25 words that says what n (and m) mean, e.g. '
        '"n = len(items); two nested loops compare every pair." When not detectable, say why.'
    )


class LLMExplanation(BaseModel):
    summary: str = Field(description="3 to 5 sentences explaining what the code does.")
    block_notes: list[BlockNote] = Field(
        description="Notes for the blocks that matter most, at most 10. Only use ids from the facts."
    )
    complexity: Complexity


class KeyPart(CodeBlock):
    """A parser block, plus the AI's note for it (None when the model wrote no note)."""

    note: str | None = None


class ExplainResponse(BaseModel):
    explanation: str
    key_parts: list[KeyPart]
    complexity: Complexity



class LLMOptimization(BaseModel):
    """What the LLM returns for /optimize (OpenAI structured output fills exactly this shape)."""

    already_optimal: bool = Field(
        description="True if the code is already good. Then return it unchanged and leave changes empty."
    )
    optimized_code: str = Field(
        description="The full improved code, same language. Raw code only: no markdown fences, no line numbers."
    )
    changes: list[str] = Field(
        description="At most 6 items. Each is one sentence under 20 words saying what changed and why."
    )


class OptimizeResponse(BaseModel):
    already_optimal: bool
    optimized_code: str
    changes: list[str]