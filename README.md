# Decode

**Live demo:** https://decode.prasadthorve.com

An AI code explainer. Paste Python or JavaScript and get a plain-English explanation, the key
parts of the code highlighted, its time and space complexity, and an optional optimised version
shown as a diff.

## Features

- **Explanation:** a short plain-English summary of what the code does.
- **Key parts:** functions, classes, loops, branches and try blocks are highlighted in the code,
  each with a short AI note. Hover to preview, click to pin.
- **Complexity:** time and space in Big-O, or "Not detectable" when it can't be worked out honestly.
- **Optimisation (on demand):** an improved version, shown as a side-by-side or unified diff, with
  a list of what changed and why.
- **History:** every snippet stays on the page, newest first.

## Architecture

```mermaid
flowchart LR
    User([User])

    subgraph Frontend["Frontend · React on Vercel"]
        UI["Code editor, results<br/>and diff view"]
    end

    subgraph Backend["Backend · FastAPI on AWS"]
        direction TB
        API["API layer<br/>input validation, rate limit"]
        Parser["Syntax parser<br/>tree-sitter"]
        Check["Output validation"]
        API --> Parser
    end

    LLM["OpenAI<br/>Responses API"]

    User --> UI
    UI -- "HTTPS / JSON" --> API
    Parser -- "code + parser facts" --> LLM
    LLM -- "structured output" --> Check
    Check -- "verified response" --> UI
```

**Request flow**

1. The API validates the input (language, size) and applies a per-IP rate limit.
2. tree-sitter extracts blocks, line numbers, loop depth, recursion and syntax errors.
3. OpenAI receives the code with these facts and returns structured JSON.
4. The backend verifies the answer against the parser results before returning it.

| Endpoint | Purpose |
|---|---|
| `POST /explain` | Summary, key parts with notes, and complexity, in one LLM call |
| `POST /optimize` | An improved version of the code, validated before it is returned |
| `POST /analyze` | Parser output only, no LLM (useful for debugging) |

**Stack:** React 19, TypeScript, Vite and CodeMirror 6 on the frontend. Python 3.12, FastAPI,
tree-sitter and the OpenAI SDK on the backend.

## Technical decisions

- **The parser decides where, the AI only describes.** tree-sitter finds every block and its exact
  line numbers. The AI may only write notes for block ids the parser produced (`b1`, `b2`, …),
  and notes for any other id are dropped. Highlighted parts therefore always exist in the code,
  and line numbers are never hallucinated.
- **Parser facts as ground truth.** The prompt includes the parser's findings (loop nesting,
  recursion, syntax errors) and numbered code lines, so the model reasons from facts instead of
  guessing the structure.
- **Structured outputs.** Responses are defined as Pydantic models and requested with OpenAI's
  structured outputs, so the API always returns valid JSON in the expected shape.
- **Validate before showing.** Optimised code is parsed again: it must have no syntax errors and
  keep every top-level function and class name. If it fails, the request is retried once with the
  problems listed, and an error is returned if it fails again. Complexity must be in Big-O form,
  otherwise it is shown as "Not detectable".
- **Optimisation on demand.** It uses a separate endpoint, so explanations stay fast and cheap.
- **One editor library.** CodeMirror powers the editor, the coloured result cards and the diff
  view, so syntax colours are identical everywhere and defined once in CSS.
- **Safe rendering.** Code is rendered through React elements only, never raw HTML.
- **Testable AI layer.** The LLM sits behind a small interface injected with FastAPI's dependency
  system, so tests replace it with a fake and run without API calls.

## AI tool selection

**OpenAI, via the Responses API** (model set by `OPENAI_MODEL`, currently `gpt-6.2-sol`).

- **Structured outputs:** strict JSON schemas from Pydantic models make the output reliable
  enough to drive the UI directly (block ids, notes, complexity, optimised code).
- **Adjustable reasoning effort:** `low` for explanations (fast, cheap) and `medium` for
  optimisation, which needs more careful thinking. Both are settings, not code.
- **Strong code understanding** for both Python and JavaScript.
- **Observability:** calls are traced in LangSmith (optional) with metadata such as task,
  language and code size, which helps with debugging prompts and checking quality.

The model works with **tree-sitter** rather than alone: the parser provides exact structure,
and the model provides understanding and language.

## Running locally

**Backend** (needs [uv](https://docs.astral.sh/uv/)):
```bash
cd backend
cp .env.example .env        # add your OPENAI_API_KEY
uv sync
uv run uvicorn app.main:app --reload    # http://127.0.0.1:8000/docs
uv run pytest
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

Set `VITE_API_URL` in `frontend/.env` if the backend isn't on `http://127.0.0.1:8000`.
