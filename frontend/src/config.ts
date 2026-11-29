import type { Language } from './type'

// Set VITE_API_URL in frontend/.env (and later in Vercel) to point at a different backend.
// A trailing slash is removed, so "https://api.example.com/" doesn't turn into "//explain".
export const API_URL: string = (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000').replace(/\/+$/, '')

// Must match MAX_CODE_CHARS in backend/app/schemas.py.
export const MAX_CODE_CHARS = 10_000

interface LanguageInfo {
  label: string
  indent: string // what the Tab key inserts
  placeholder: string
}

export const LANGUAGES: Record<Language, LanguageInfo> = {
  python: {
    label: 'Python',
    indent: '    ',
    placeholder: 'def greet(name):\n    return f"Hello, {name}!"',
  },
  javascript: {
    label: 'JavaScript',
    indent: '  ',
    placeholder: 'const greet = (name) => `Hello, ${name}!`',
  },
}

export const LANGUAGE_IDS = Object.keys(LANGUAGES) as Language[]