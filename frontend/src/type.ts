export type Language = 'python' | 'javascript'

/** Must match BlockKind in backend/app/schemas.py. */
export type BlockKind = 'function' | 'class' | 'loop' | 'branch' | 'try'

/** One key part of the code: found by the parser, with an optional AI note. */
export interface KeyPart {
  id: string // "b1", "b2", ... in source order
  kind: BlockKind
  name: string | null
  start_line: number // 1-based
  end_line: number
  loop_depth: number | null // loops only: 2 = a loop inside a loop
  note: string | null
}

/** Time and space complexity in Big-O, or "not detectable" with the reason why. */
export interface Complexity {
  detectable: boolean
  time: string | null // like "O(n²)"; null when not detectable
  space: string | null
  reason: string // says what n means, or why it can't be worked out
}

/** What POST /explain returns. */
export interface ExplainResponse {
  explanation: string
  key_parts: KeyPart[]
  complexity: Complexity
}

/** What POST /optimize returns. */
export interface OptimizeResponse {
  already_optimal: boolean
  optimized_code: string
  changes: string[] // what changed and why, one sentence each
}

/** One submitted snippet and its explanation, shown as a card. */
export interface Snippet {
  id: string
  language: Language
  code: string
  explanation: string
  keyParts: KeyPart[]
  complexity: Complexity
  createdAt: Date
}
