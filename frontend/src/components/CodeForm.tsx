import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { LANGUAGE_IDS, LANGUAGES, MAX_CODE_CHARS } from '../config'
import type { Language } from '../type'

interface CodeFormProps {
  /** Resolves to true when the explanation arrived, so the box can be cleared. */
  onSubmit: (code: string, language: Language) => Promise<boolean>
  busy: boolean
  error: string | null
}

/** The editor card: language picker, code box and the Summarise button. */
export function CodeForm({ onSubmit, busy, error }: CodeFormProps) {
  const [language, setLanguage] = useState<Language>('python')
  const [code, setCode] = useState('')
  const canSubmit = code.trim() !== '' && !busy

  async function submit() {
    if (!canSubmit) return
    const succeeded = await onSubmit(code, language)
    if (succeeded) setCode('') // ready for the next snippet; this one is now in the list below
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void submit()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Ctrl+Enter (Cmd+Enter on Mac) submits. Plain Enter must add a new line: this is code.
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      void submit()
      return
    }

    // Tab indents instead of jumping to the next button. Shift+Tab still moves focus away,
    // so keyboard users can always leave the box.
    if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault()
      const box = event.currentTarget
      const { selectionStart, selectionEnd } = box
      const indent = LANGUAGES[language].indent
      setCode(code.slice(0, selectionStart) + indent + code.slice(selectionEnd))
      // React re-renders the box first, then we put the cursor after the inserted spaces.
      requestAnimationFrame(() => {
        box.selectionStart = box.selectionEnd = selectionStart + indent.length
      })
    }
  }

  const nearLimit = code.length > MAX_CODE_CHARS * 0.9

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
        <span className={nearLimit ? 'char-count near-limit' : 'char-count'}>
          {code.length.toLocaleString()} / {MAX_CODE_CHARS.toLocaleString()}
        </span>
      </div>

      <label htmlFor="code" className="visually-hidden">
        Code
      </label>
      <textarea
        id="code"
        className="code-input"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={LANGUAGES[language].placeholder}
        maxLength={MAX_CODE_CHARS}
        rows={12}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoFocus
      />

      <div className="card-footer">
        {error && (
          <p className="error" role="alert">
            {error}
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