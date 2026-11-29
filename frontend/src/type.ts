export type Language = 'python' | 'javascript'

/** What POST /explain returns. */
export interface ExplainResponse {
  explanation: string
}

/** One submitted snippet and its explanation, shown as a card. */
export interface Snippet {
  id: string
  language: Language
  code: string
  explanation: string
  createdAt: Date
}