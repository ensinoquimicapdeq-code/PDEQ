import { useCallback, useSyncExternalStore } from 'react'
import { groupKey, loadChapters, loadSearchIndex, type Loaded } from './catalog'

/** Situação de um carregamento sob demanda. */
export type LoadState<T> = { status: 'carregando' } | { status: 'erro' } | { status: 'pronto'; data: T }

const LOADING: LoadState<never> = { status: 'carregando' }
const SEARCH = '#busca'
const states = new Map<string, LoadState<unknown>>()

const start = (key: string): Promise<unknown> => (key === SEARCH ? loadSearchIndex() : loadChapters(key ? key.split('|') : []))

/**
 * Acompanha um carregamento identificado por `key`. O resultado fica guardado,
 * então voltar a uma página já vista não mostra "carregando" de novo.
 */
function useKeyed<T>(key: string): LoadState<T> {
  const subscribe = useCallback(
    (notify: () => void) => {
      let live = true
      if (states.get(key)?.status !== 'pronto') {
        states.delete(key)
        start(key)
          .then(
            (data) => states.set(key, { status: 'pronto', data }),
            () => states.set(key, { status: 'erro' }),
          )
          .then(() => {
            if (live) notify()
          })
      }
      return () => {
        live = false
      }
    },
    [key],
  )
  const snapshot = useCallback(() => (states.get(key) ?? LOADING) as LoadState<T>, [key])
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** Questões dos assuntos pedidos. */
export const useChapters = (ids: string[]) => useKeyed<Loaded>(groupKey(ids))

/** Texto de todas as questões, para a busca. */
export const useSearchIndex = () => useKeyed<ReadonlyMap<string, string>>(SEARCH)
