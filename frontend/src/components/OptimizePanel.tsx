import { useEffect, useState } from 'react'
import { optimizeCode } from '../api'
import type { Language, OptimizeResponse } from '../type'
import { DiffView, type DiffMode } from './DiffView'

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'done'; result: OptimizeResponse }

/** "Suggest optimisation": asks the AI for a better version on demand, and shows it as a diff. */
export function OptimizePanel({ code, language }: { code: string; language: Language }) {
  const [state, setState] = useState<State>({ status: 'idle' })

  async function suggest() {
    setState({ status: 'loading' })
    try {
      setState({ status: 'done', result: await optimizeCode(code, language) })
    } catch (err) {
      setState({ status: 'error', message: err instanceof Error ? err.message : 'Something went wrong.' })
    }
  }

  return (
    <section className="optimize-panel" aria-label="Optimisation">
      {state.status === 'idle' && (
        <button type="button" className="button-secondary" onClick={() => void suggest()}>
          Suggest optimisation ✨
        </button>
      )}

      {state.status === 'loading' && (
        <div className="optimize-row" role="status">
          <button type="button" className="button-secondary" disabled>
            Optimising…
          </button>
          <span className="typing" aria-label="Writing the optimised version">
            <span />
            <span />
            <span />
          </span>
        </div>
      )}

      {state.status === 'error' && (
        <div className="optimize-row">
          <p className="error optimize-error" role="alert">
            {state.message}
          </p>
          <button type="button" className="button-secondary" onClick={() => void suggest()}>
            Try again
          </button>
        </div>
      )}

      {state.status === 'done' && state.result.already_optimal && (
        <p className="optimize-ok" role="status">
          Looks good already ✓
        </p>
      )}

      {state.status === 'done' && !state.result.already_optimal && (
        <OptimizedResult original={code} language={language} result={state.result} />
      )}
    </section>
  )
}

function OptimizedResult({
  original,
  language,
  result,
}: {
  original: string
  language: Language
  result: OptimizeResponse
}) {
  // Side by side needs room, so phones start on unified.
  const [mode, setMode] = useState<DiffMode>(() =>
    window.matchMedia('(max-width: 640px)').matches ? 'unified' : 'split',
  )
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle')

  // "Copied ✓" goes back to "Copy optimised code" after 2 seconds.
  useEffect(() => {
    if (copy === 'idle') return
    const timer = setTimeout(() => setCopy('idle'), 2000)
    return () => clearTimeout(timer)
  }, [copy])

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(result.optimized_code)
      setCopy('copied')
    } catch {
      setCopy('failed') // e.g. the browser blocked clipboard access
    }
  }

  return (
    <div className="optimized">
      <div className="optimized-header">
        <span className="label">Optimised version</span>
        <div className="toggle" role="group" aria-label="Diff layout">
          <button type="button" aria-pressed={mode === 'split'} onClick={() => setMode('split')}>
            Side by side
          </button>
          <button type="button" aria-pressed={mode === 'unified'} onClick={() => setMode('unified')}>
            Unified
          </button>
        </div>
      </div>

      <DiffView original={original} optimized={result.optimized_code} language={language} mode={mode} />

      {result.changes.length > 0 && (
        <div className="changes">
          <span className="label">What changed</span>
          <ul>
            {result.changes.map((change, index) => (
              <li key={index}>{change}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="optimized-footer">
        <span className="ai-note">AI suggestion. Review before using.</span>
        <button type="button" className="button-secondary" onClick={() => void copyCode()}>
          {copy === 'copied' ? 'Copied ✓' : copy === 'failed' ? "Couldn't copy" : 'Copy optimised code'}
        </button>
      </div>
    </div>
  )
}
