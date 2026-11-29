import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { MergeView, unifiedMergeView } from '@codemirror/merge'
import { EditorState, type Extension } from '@codemirror/state'
import { EditorView, lineNumbers } from '@codemirror/view'
import { useEffect, useRef } from 'react'
import { decodeEditorTheme } from '../codeTheme'
import type { Language } from '../type'

export type DiffMode = 'split' | 'unified'

interface DiffViewProps {
  original: string
  optimized: string
  language: Language
  mode: DiffMode
}

// Long unchanged stretches fold into "⋯ N unchanged lines", keeping 2 lines of context.
const COLLAPSE = { margin: 2, minSize: 4 }

/**
 * Original vs optimised code, using CodeMirror's merge view. Read-only, and coloured with the same
 * theme as the editor. CodeMirror isn't React, so it's created in an effect and destroyed on cleanup.
 */
export function DiffView({ original, optimized, language, mode }: DiffViewProps) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const parent = host.current
    if (!parent) return

    // Trailing blank lines would otherwise show up as a change.
    const a = original.replace(/\s+$/, '')
    const b = optimized.replace(/\s+$/, '')
    const shared = (label: string): Extension[] => [
      language === 'python' ? python() : javascript(),
      decodeEditorTheme,
      lineNumbers(),
      EditorState.readOnly.of(true),
      EditorView.editable.of(false),
      EditorView.contentAttributes.of({ 'aria-label': label }),
    ]

    const view =
      mode === 'split'
        ? new MergeView({
            a: { doc: a, extensions: shared('Original code') },
            b: { doc: b, extensions: shared('Optimised code') },
            parent,
            collapseUnchanged: COLLAPSE,
            gutter: true,
          })
        : new EditorView({
            doc: b,
            parent,
            extensions: [
              ...shared('Optimised code, with removed lines from the original'),
              unifiedMergeView({ original: a, mergeControls: false, collapseUnchanged: COLLAPSE, gutter: true }),
            ],
          })

    return () => view.destroy() // rebuilt whenever the props change
  }, [original, optimized, language, mode])

  return <div ref={host} className={`diff-view diff-${mode}`} />
}
