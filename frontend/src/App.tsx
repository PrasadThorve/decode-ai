import { useState } from 'react'
import { explainCode } from './api'
import { CodeForm } from './components/CodeForm'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { PendingCard, SnippetCard } from './components/SnippetCard'
import type { Language, Snippet } from './type'

function App() {
  const [snippets, setSnippets] = useState<Snippet[]>([])
  const [pending, setPending] = useState<{ code: string; language: Language } | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(code: string, language: Language): Promise<boolean> {
    setError(null)
    setPending({ code, language })
    try {
      const { explanation, key_parts, complexity } = await explainCode(code, language)
      const snippet: Snippet = {
        id: crypto.randomUUID(),
        language,
        code,
        explanation,
        keyParts: key_parts,
        complexity,
        createdAt: new Date(),
      }
      setSnippets((current) => [snippet, ...current]) // newest first
      return true
    } catch (err) {
      // Keep the code in the box so the user can just try again.
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      return false
    } finally {
      setPending(null)
    }
  }

  const hasResults = pending !== null || snippets.length > 0

  return (
    <div className="app">
      <Header />

      <main className="page">
        <section className="hero">
          <p className="eyebrow">Built for curious developers</p>
          <h1 className="display">
            Every line has a story.
            <br />
            Decode tells it.
          </h1>
          <p className="lead">
            I built Decode for the moments when code is hard to follow. Paste a snippet and get a clear
            explanation, its key parts, its complexity, and a cleaner version if there is one.
          </p>
        </section>

        <CodeForm onSubmit={handleSubmit} busy={pending !== null} error={error} />

        {hasResults && (
          <section className="results" aria-label="Explanations">
            <h2 className="section-title">
              Explanations <span className="count">{snippets.length}</span>
            </h2>
            {pending && <PendingCard code={pending.code} language={pending.language} />}
            {snippets.map((snippet) => (
              <SnippetCard key={snippet.id} snippet={snippet} />
            ))}
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default App