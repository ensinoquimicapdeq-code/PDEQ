import { useCallback, useSyncExternalStore } from 'react'
import { nextBox, type Boxes } from '../domain/leitner'

/** Caixas dos flashcards, guardadas neste navegador (como o resto do progresso). */
const KEY = 'pdeq:flashcards:v1'
const listeners = new Set<() => void>()
let cache: Boxes | null = null

function read(): Boxes {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return parsed && typeof parsed === 'object' ? (parsed as Boxes) : {}
  } catch {
    return {}
  }
}

const get = () => (cache ??= read())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useFlashcardBoxes() {
  const boxes = useSyncExternalStore(subscribe, get, get)
  const answer = useCallback((cardId: string, knew: boolean) => {
    const current = get()
    cache = { ...current, [cardId]: nextBox(current[cardId], knew) }
    try {
      localStorage.setItem(KEY, JSON.stringify(cache))
    } catch {
      // Sem armazenamento: vale só nesta visita.
    }
    listeners.forEach((l) => l())
  }, [])
  return { boxes, answer }
}
