import { javascriptLanguage } from '@codemirror/lang-javascript'
import { pythonLanguage } from '@codemirror/lang-python'
import { classHighlighter, highlightCode } from '@lezer/highlight'
import { useMemo, type ReactNode, type Ref } from 'react'
import type { KeyPart, Language } from '../type'

interface CodeViewProps {
  code: string
  language: Language
  /** Key parts to mark in the gutter. */
  parts?: KeyPart[]
  /** The part being hovered or pinned: its lines are tinted and the rest are dimmed. */
  active?: KeyPart | null
  /** The scroll box, so the card can scroll to a part. */
  ref?: Ref<HTMLPreElement>
}

/**
 * Read-only code with line numbers and syntax colours, matching the editor.
 *
 * It uses the same parser and the same `tok-*` classes as the CodeMirror editor, so the colours
 * come from one place (index.css). Line numbers can't be selected, so copying gives clean code.
 */
const NO_PARTS: KeyPart[] = [] // one shared empty list, so useMemo below doesn't rerun every render

export function CodeView({ code, language, parts = NO_PARTS, active = null, ref }: CodeViewProps) {
  const lines = useMemo(() => colourLines(code, language), [code, language])
  const barKinds = useMemo(() => innermostParts(parts, lines.length), [parts, lines.length])

  const preClass = active ? `code-view highlighting kind-${active.kind}` : 'code-view'

  return (
    <pre className={preClass} ref={ref}>
      <code>
        {lines.map((tokens, index) => {
          const lineNumber = index + 1
          const isActive = active !== null && lineNumber >= active.start_line && lineNumber <= active.end_line
          const barKind = barKinds[index]
          return (
            // One span per line, so a key part can light up exactly its lines.
            <span key={index} className={isActive ? 'code-line is-active' : 'code-line'} data-line={lineNumber}>
              <span className="line-number" aria-hidden="true">
                {lineNumber}
              </span>
              {parts.length > 0 && (
                <span className={barKind ? `line-bar kind-${barKind}` : 'line-bar'} aria-hidden="true" />
              )}
              {tokens.length > 0 ? tokens : ' '}
            </span>
          )
        })}
      </code>
    </pre>
  )
}

/** For each line, the kind of the innermost (smallest) part that contains it, if any. */
function innermostParts(parts: KeyPart[], lineCount: number): (KeyPart['kind'] | null)[] {
  const kinds: (KeyPart['kind'] | null)[] = Array.from({ length: lineCount }, () => null)
  // Paint the biggest parts first, so smaller ones inside them paint over and win.
  const bySizeDesc = [...parts].sort((a, b) => b.end_line - b.start_line - (a.end_line - a.start_line))
  for (const part of bySizeDesc) {
    for (let line = part.start_line; line <= Math.min(part.end_line, lineCount); line++) {
      kinds[line - 1] = part.kind
    }
  }
  return kinds
}

/** Splits the code into lines, each a list of coloured pieces (React elements, never raw HTML). */
function colourLines(code: string, language: Language): ReactNode[][] {
  const text = code.replace(/\n+$/, '') // no empty numbered lines at the end
  const parser = language === 'python' ? pythonLanguage.parser : javascriptLanguage.parser
  const tree = parser.parse(text)

  const lines: ReactNode[][] = [[]]
  highlightCode(
    text,
    tree,
    classHighlighter,
    // A piece of text, plus its classes like "tok-keyword" ("" for plain text).
    (piece, classes) => {
      const line = lines[lines.length - 1]
      line.push(
        classes ? (
          <span key={line.length} className={classes}>
            {piece}
          </span>
        ) : (
          piece
        ),
      )
    },
    // A line break: start a new line. Multi-line strings and comments are split here too.
    () => lines.push([]),
  )
  return lines
}
