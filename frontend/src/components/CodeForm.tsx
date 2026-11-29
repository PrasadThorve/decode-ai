import { indentWithTab } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { indentUnit } from '@codemirror/language'
import { Prec } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import CodeMirror from '@uiw/react-codemirror'
import { useMemo, useState, type FormEvent } from 'react'
import { decodeEditorTheme } from '../codeTheme'
import { LANGUAGE_IDS, LANGUAGES, MAX_CODE_CHARS } from '../config'
import type { Language } from '../type'

interface CodeFormProps {
  /** Resolves to true when the explanation arrived, so the box can be cleared. */
  onSubmit: (code: string, language: Language) => Promise<boolean>
  busy: boolean
  error: string | null
}

/** The editor card: language picker, code editor and the Summarise button. */
export function CodeForm({ onSubmit, busy, error }: CodeFormProps) {
  const [language, setLanguage] = useState<Language>('python')
  const [code, setCode] = useState('')

  // CodeMirror has no maxLength, so the limit is checked here (the backend also rejects it with a 422).
  const tooLong = code.length > MAX_CODE_CHARS
  const nearLimit = code.length > MAX_CODE_CHARS * 0.9
  const canSubmit = code.trim() !== '' && !busy && !tooLong

  const extensions = useMemo(
    () => [
      language === 'python' ? python() : javascript(),
      indentUnit.of(LANGUAGES[language].indent), // 4 spaces for Python, 2 for JavaScript
      // Tab indents and Shift+Tab outdents. Esc then Tab still moves focus out of the editor.
      keymap.of([indentWithTab]),
      // Ctrl/Cmd+Enter submits the form, like clicking Summarise. Highest precedence, so it
      // wins over the default "insert blank line" binding for the same keys.
      Prec.highest(
        keymap.of([
          {
            key: 'Mod-Enter',
            run: (view) => {
              view.dom.closest('form')?.requestSubmit()
              return true
            },
          },
        ]),
      ),
      EditorView.contentAttributes.of({ 'aria-label': 'Code' }),
    ],
    [language],
  )

  async function submit() {
    if (!canSubmit) return
    const succeeded = await onSubmit(code, language)
    if (succeeded) setCode('') // ready for the next snippet; this one is now in the list below
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void submit()
  }

  const countClass = tooLong ? 'char-count over-limit' : nearLimit ? 'char-count near-limit' : 'char-count'

  return (
    <form className="card editor" onSubmit={handleSubmit}>
      <div className="card-header">
        <label className="pill-select">
          <span className="visually-hidden">Language</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value as Language)} disabled={busy}>
            {LANGUAGE_IDS.map((id) => (
              <option key={id} value={id}>
                {LANGUAGES[id].label}
              </option>
            ))}
          </select>
        </label>
        <span className={countClass}>
          {code.length.toLocaleString()} / {MAX_CODE_CHARS.toLocaleString()}
        </span>
      </div>

      <CodeMirror
        className="code-editor"
        value={code}
        onChange={setCode}
        extensions={extensions}
        theme={decodeEditorTheme}
        placeholder={LANGUAGES[language].placeholder}
        readOnly={busy}
        autoFocus
        minHeight="260px"
        maxHeight="60vh"
        basicSetup={{ foldGutter: false }}
      />

      <div className="card-footer">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {tooLong && (
          <p className="error" role="alert">
            That's over {MAX_CODE_CHARS.toLocaleString()} characters. Shorten the code to summarise it.
          </p>
        )}
        <div className="footer-row">
          <span className="hint">
            <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>Enter</kbd> to summarise
          </span>
          <button type="submit" className="button-primary" disabled={!canSubmit}>
            {busy ? 'Summarising…' : 'Summarise'}
          </button>
        </div>
      </div>
    </form>
  )
}
