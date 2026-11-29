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


class ExplainResponse(BaseModel):
    explanation: str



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