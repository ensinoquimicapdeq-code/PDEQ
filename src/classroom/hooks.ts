import { useCallback, useEffect, useRef, useState } from 'react'

/** Carrega dados assíncronos e permite recarregar. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const counter = useRef(0)
  // A lista de dependências vem de quem chama, como num useEffect.
  // oxlint-disable-next-line react/use-memo, react-hooks/exhaustive-deps
  const run = useCallback(load, deps)

  const reload = useCallback(async () => {
    const n = ++counter.current
    try {
      const value = await run()
      if (n === counter.current) {
        setData(value)
        setError(null)
      }
    } catch (e) {
      if (n === counter.current) setError(e instanceof Error ? e.message : 'Algo deu errado.')
    } finally {
      if (n === counter.current) setLoading(false)
    }
  }, [run])

  // Trocou o que se busca (outra turma, outra atividade): some o dado antigo
  // antes de chegar o novo, para não mostrar nem agir sobre o item errado.
  const first = useRef(run)
  useEffect(() => {
    if (first.current !== run) {
      // oxlint-disable-next-line react/set-state-in-effect
      setData(null)
      // oxlint-disable-next-line react/set-state-in-effect
      setLoading(true)
      first.current = run
    }
    // Busca de dados: o estado só muda depois da resposta do servidor.
    // oxlint-disable-next-line react/set-state-in-effect
    void reload()
  }, [run, reload])

  return { data, error, loading, reload, setData }
}

/** Relógio que anda sozinho: datas de abertura e fechamento mudam a tela sem recarregar. */
export function useNow(everyMs = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(t)
  }, [everyMs])
  return now
}

/** Executa uma ação de botão mostrando "enviando" e o erro, se houver. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = useCallback(async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo deu errado.')
      return false
    } finally {
      setBusy(false)
    }
  }, [])
  return { busy, error, run, setError }
}

const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })

export function relativeTime(iso: string, now = Date.now()): string {
  const diff = (Date.parse(iso) - now) / 1000
  const abs = Math.abs(diff)
  if (abs < 60) return 'agora'
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), 'day')
  return new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
}

export function formatDue(iso: string | null): string {
  if (!iso) return 'Sem prazo'
  return new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function copyText(text: string) {
  return navigator.clipboard?.writeText(text)
}
