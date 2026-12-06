import { useCallback, useSyncExternalStore } from 'react'
import { emptyProgress, migrate, type Progress } from '../domain/progress'

/**
 * Onde o progresso fica guardado. Hoje é o próprio navegador (localStorage).
 * Para guardar num servidor (e permitir que o professor veja a turma),
 * basta criar outra implementação desta interface e trocar em `repository`.
 */
export interface ProgressRepository {
  load(): Progress
  save(progress: Progress): void
  subscribe(onChange: () => void): () => void
}

const STORAGE_KEY = 'pdeq:progresso:v1'

function createLocalRepository(): ProgressRepository {
  const listeners = new Set<() => void>()
  let cache: Progress | null = null

  const read = (): Progress => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      return raw ? migrate(JSON.parse(raw)) : emptyProgress()
    } catch {
      return emptyProgress()
    }
  }

  if (typeof window !== 'undefined') {
    // Mantém abas diferentes do navegador sincronizadas.
    window.addEventListener('storage', (e) => {
      if (e.key !== STORAGE_KEY) return
      cache = read()
      listeners.forEach((l) => l())
    })
  }

  return {
    load() {
      cache ??= read()
      return cache
    },
    save(progress) {
      cache = progress
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
      } catch {
        // Modo privado ou armazenamento cheio: o progresso vale só nesta sessão.
      }
      listeners.forEach((l) => l())
    },
    subscribe(onChange) {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
  }
}

export const repository: ProgressRepository = createLocalRepository()

export function useProgress(): [Progress, (change: (p: Progress) => Progress) => void] {
  const progress = useSyncExternalStore(repository.subscribe, repository.load, repository.load)
  const update = useCallback((change: (p: Progress) => Progress) => {
    repository.save(change(repository.load()))
  }, [])
  return [progress, update]
}

export const nowISO = () => new Date().toISOString()
