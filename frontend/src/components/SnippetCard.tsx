import { useRef, useState } from 'react'
import { LANGUAGES } from '../config'
import type { KeyPart, Language, Snippet } from '../type'
import { CodeView } from './CodeView'
import { ComplexityBar } from './ComplexityBar'
import { KeyPartList } from './KeyPartList'
import { OptimizePanel } from './OptimizePanel'

/** One submitted snippet: its code, its key parts with AI notes, and the AI's explanation. */
export function SnippetCard({ snippet }: { snippet: Snippet }) {
  const time = snippet.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [pinnedId, setPinnedId] = useState<string | null>(null)
  const codeBox = useRef<HTMLPreElement>(null)

  // Hovering previews a part. When nothing is hovered, the pinned part stays lit.
  const activeId = hoveredId ?? pinnedId
  const active = snippet.keyParts.find((part) => part.id === activeId) ?? null
  const hasParts = snippet.keyParts.length > 0

  function togglePin(part: KeyPart) {
    if (pinnedId === part.id) {
      setPinnedId(null)
      return
    }
    setPinnedId(part.id)
    scrollToLine(part.start_line)
  }

  /** Scrolls only the code box (not the whole page) so the line is near the top. */
  function scrollToLine(lineNumber: number) {
    const box = codeBox.current
    const line = box?.querySelector<HTMLElement>(`[data-line="${lineNumber}"]`)
    if (!box || !line) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // offsetTop is measured from the box, because .code-view is position: relative.
    // One line of space above keeps a little context visible.
    box.scrollTo({ top: line.offsetTop - line.offsetHeight, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  return (
    <article className="card snippet">
      <SnippetHeader language={snippet.language} note={time} />
      <div className={hasParts ? 'snippet-body has-parts' : 'snippet-body'}>
        <CodeView
          ref={codeBox}
          code={snippet.code}
          language={snippet.language}
          parts={snippet.keyParts}
          active={active}
        />
        {hasParts && (
          <KeyPartList
            parts={snippet.keyParts}
            pinnedId={pinnedId}
            onHover={setHoveredId}
            onTogglePin={togglePin}
          />
        )}
      </div>
      <ComplexityBar complexity={snippet.complexity} />
      <div className="explanation">
        <span className="label">Explanation</span>
        <p>{snippet.explanation}</p>
      </div>
      <OptimizePanel code={snippet.code} language={snippet.language} />
    </article>
  )
}

/** Shown while the backend is working: the code, plus three bouncing dots. */
export function PendingCard({ code, language }: { code: string; language: Language }) {
  return (
    <article className="card snippet" aria-busy="true">
      <SnippetHeader language={language} note="Summarising…" />
      <CodeView code={code} language={language} />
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
