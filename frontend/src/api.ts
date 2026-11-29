// Every call to the backend goes through this file.

import { API_URL } from './config'
import type { ExplainResponse, Language, OptimizeResponse } from './type'

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function explainCode(code: string, language: Language): Promise<ExplainResponse> {
  return post<ExplainResponse>('/explain', code, language)
}

export function optimizeCode(code: string, language: Language): Promise<OptimizeResponse> {
  return post<OptimizeResponse>('/optimize', code, language)
}

/** POSTs {code, language}. Every endpoint shares this, so errors read the same everywhere. */
async function post<T>(path: string, code: string, language: Language): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, language }),
    })
  } catch {
    // fetch only throws when it can't reach the server at all.
    throw new ApiError(
      0,
      import.meta.env.DEV
        ? "Can't reach the Decode API. Is the backend running on port 8000?"
        : "Can't reach the Decode API. Please check your connection and try again.",
    )
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new ApiError(response.status, errorMessage(body, response.status))
  }
  return (await response.json()) as T
}

/** Turns FastAPI's error body into one readable sentence. */
function errorMessage(body: unknown, status: number): string {
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string') {
    return detail // our own errors, like the 502 "The AI model didn't respond"
  }
  // Validation errors (422) come as a list: [{"msg": "Value error, Code must not be empty", ...}]
  if (Array.isArray(detail) && typeof detail[0]?.msg === 'string') {
    return detail[0].msg.replace(/^Value error, /, '')
  }
  return `Request failed (${status}).`
}