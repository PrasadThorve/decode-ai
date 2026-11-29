import { syntaxHighlighting } from '@codemirror/language'
import { EditorView } from '@codemirror/view'
import { classHighlighter } from '@lezer/highlight'

/**
 * The editor's look, in the LeaseMate palette. Uses the CSS variables from index.css,
 * so the editor follows the rest of the theme.
 */
const look = EditorView.theme({
  // Transparent: the .code-editor wrapper paints var(--cream-light) and the orange focus ring,
  // and an editor background would cover that ring.
  '&': {
    backgroundColor: 'transparent',
    color: 'var(--text)',
    fontSize: '0.9rem',
  },
  '&.cm-focused': {
    outline: 'none', // the wrapper's orange ring shows focus instead
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    lineHeight: '1.6',
  },
  '.cm-content': {
    padding: '16px 0',
    caretColor: 'var(--burgundy)',
  },
  '.cm-line': {
    padding: '0 18px 0 6px',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: 'var(--burgundy)',
    borderLeftWidth: '2px',
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    color: 'var(--label)',
    border: 'none',
  },
  '.cm-lineNumbers .cm-gutterElement': {
    padding: '0 8px 0 14px',
  },
  '.cm-activeLine': {
    backgroundColor: 'rgb(224 133 0 / 0.07)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'transparent',
    color: 'var(--burgundy)',
  },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
    {
      backgroundColor: 'rgb(224 133 0 / 0.22)',
    },
  '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
    backgroundColor: 'rgb(224 133 0 / 0.18)',
    outline: '1px solid rgb(224 133 0 / 0.5)',
  },
  '.cm-placeholder': {
    color: 'var(--label)',
  },
})

/**
 * classHighlighter gives each token a CSS class like `tok-keyword`. The colours for those
 * classes live in index.css only, so the result cards (Phase 2) can reuse them.
 */
export const decodeEditorTheme = [look, syntaxHighlighting(classHighlighter)]
