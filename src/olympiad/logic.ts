/** Regras das olimpíadas que não dependem do servidor (as mesmas da migração 0007). */

/** Versão do termo de uso. Mudou o texto? Mude aqui e em terms_version() no banco. */
export const TERMS_VERSION = '2026-12'

/** "Ana Beatriz Lima" -> "Ana Lima": primeiro nome e um sobrenome, como no ranking. */
export function displayName(full: string): string {
  const p = full.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return 'Estudante'
  return p.length === 1 ? p[0] : `${p[0]} ${p[p.length - 1]}`
}

/** Dia (AAAA-MM-DD) no horário de São Luís. */
export function localDay(iso: string | number | Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
}

const prevDay = (day: string) => {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

/** Ofensiva: dias seguidos com resposta, terminando hoje ou ontem. */
export function streakFrom(days: Iterable<string>, today: string): number {
  const set = new Set(days)
  let d = set.has(today) ? today : prevDay(today)
  let n = 0
  while (set.has(d)) {
    n++
    d = prevDay(d)
  }
  return n
}

/** 100 por acerto + 20 por acerto seguido antes deste na fase (até +100). */
export function pointsFor(correct: boolean, combo: number): number {
  return correct ? 100 + Math.min(combo, 5) * 20 : 0
}

export type Phase = 'soon' | 'open' | 'closed'

export function phaseOf(opens: string, closes: string, now: number): Phase {
  if (now < Date.parse(opens)) return 'soon'
  if (now > Date.parse(closes)) return 'closed'
  return 'open'
}

/** Próxima questão sem resposta (-1: terminou). */
export function nextQuestion(questionIds: string[], answered: Iterable<string>): number {
  const done = new Set(answered)
  return questionIds.findIndex((id) => !done.has(id))
}

const DAY = 86_400_000

/** "termina em 3 dias", "começa amanhã", "encerrada em 12/03". */
export function phaseLabel(opens: string, closes: string, now: number, closedWord = 'encerrada'): string {
  const phase = phaseOf(opens, closes, now)
  const date = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Fortaleza' })
  const days = (iso: string) => Math.ceil((Date.parse(iso) - now) / DAY)
  if (phase === 'closed') return `${closedWord} em ${date(closes)}`
  if (phase === 'soon') {
    const n = days(opens)
    return n <= 1 ? `começa ${localDay(opens) === localDay(now) ? 'hoje' : 'amanhã'}` : `começa em ${n} dias (${date(opens)})`
  }
  const n = days(closes)
  if (n <= 1) return localDay(closes) === localDay(now) ? 'termina hoje' : 'termina amanhã'
  return `termina em ${n} dias`
}
