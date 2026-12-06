import { useSyncExternalStore } from 'react'
import type { IndexRow } from './types'

/** Última tentativa em cada questão do banco. Fica só neste aparelho (localStorage). */
export interface Attempt {
  /** c = certa, e = errada */
  o: 'c' | 'e'
  /** quando respondeu (ms) */
  at: number
  /** quantas vezes respondeu */
  n: number
}

export type Attempts = Readonly<Record<string, Attempt>>

const STORAGE_KEY = 'pdeq:banco:v1'
const listeners = new Set<() => void>()
let cache: Attempts | null = null

function read(): Attempts {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const data: unknown = raw ? JSON.parse(raw) : {}
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as Attempts) : {}
  } catch {
    return {}
  }
}

function write(next: Attempts) {
  cache = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Modo privado ou armazenamento cheio: vale só nesta sessão.
  }
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return
    cache = read()
    listeners.forEach((l) => l())
  })
}

export function getAttempts(): Attempts {
  cache ??= read()
  return cache
}

export function recordAttempt(id: string, correct: boolean, now = Date.now()) {
  const all = getAttempts()
  write({ ...all, [id]: { o: correct ? 'c' : 'e', at: now, n: (all[id]?.n ?? 0) + 1 } })
}

export function clearAttempts() {
  write({})
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

export function useAttempts(): Attempts {
  return useSyncExternalStore(subscribe, getAttempts, getAttempts)
}

export interface Tally {
  total: number
  solved: number
  right: number
  /** % de acerto entre as resolvidas */
  score: number
}

export function tally(rows: IndexRow[], attempts: Attempts): Tally {
  let solved = 0
  let right = 0
  for (const row of rows) {
    const a = attempts[row.id]
    if (!a) continue
    solved += 1
    if (a.o === 'c') right += 1
  }
  return { total: rows.length, solved, right, score: solved ? Math.round((right / solved) * 100) : 0 }
}
