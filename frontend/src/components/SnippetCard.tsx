import { LANGUAGES } from '../config'
import type { Language, Snippet } from '../type'

/** One submitted snippet: its code with line numbers, and the AI's explanation. */
export function SnippetCard({ snippet }: { snippet: Snippet }) {
  const time = snippet.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  return (
    <article className="card snippet">
      <SnippetHeader language={snippet.language} note={time} />
      <CodeView code={snippet.code} />
      <div className="explanation">
        <span className="label">Explanation</span>
        <p>{snippet.explanation}</p>
      </div>
    </article>
  )
}

/** Shown while the backend is working: the code, plus three bouncing dots. */
export function PendingCard({ code, language }: { code: string; language: Language }) {
  return (
    <article className="card snippet" aria-busy="true">
      <SnippetHeader language={language} note="Summarising…" />
      <CodeView code={code} />
      <div className="explanation" role="status">
        <span className="label">Explanation</span>
        <span className="typing" aria-label="Writing the explanation">
          <span />
          <span />
          <span />
        </span>
      </div>
    </article>
  )
}

function SnippetHeader({ language, note }: { language: Language; note: string }) {
  return (
    <div className="snippet-header">
      <span className="lang-chip">
        <span className="chip-dot" aria-hidden="true" />
        {LANGUAGES[language].label}
      </span>
      <span className="snippet-note">{note}</span>
    </div>
  )
}

/** Read-only code with line numbers. Line numbers can't be selected, so copying gives clean code. */
function CodeView({ code }: { code: string }) {
  const lines = code.replace(/\n+$/, '').split('\n')

  return (
    <pre className="code-view">
      <code>
        {lines.map((line, index) => (
          <span key={index} className="code-line">
            <span className="line-number" aria-hidden="true">
              {index + 1}
            </span>
            {line || ' '}
          </span>
        ))}
      </code>
    </pre>
  )
}