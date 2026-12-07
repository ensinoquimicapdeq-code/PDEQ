/**
 * Simulado com duas fontes: as questões comentadas do PDEQ e as de múltipla
 * escolha do banco de vestibular. Funções puras: quem carrega o banco é a página.
 */
import type { ChoiceQuestion } from '../bank/types'
import type { AreaId, Question, Topic } from '../content/types'
import type { ExamRecord } from './progress'
import { percent, prepareQuestion, shuffle, type PreparedQuestion, type Rng } from './quiz'

export type ExamSource = 'banco' | 'pdeq' | 'ambos'

export const SOURCE_LABEL: Record<ExamSource, string> = {
  banco: 'Vestibulares',
  pdeq: 'Comentadas do PDEQ',
  ambos: 'As duas',
}

/** Questão do PDEQ, com as alternativas embaralhadas. */
export interface PdeqItem {
  kind: 'pdeq'
  id: string
  /** tema (id) e nome, para o resumo por assunto */
  group: string
  groupTitle: string
  area: AreaId
  prepared: PreparedQuestion
}

/** Questão do banco de vestibular: as alternativas ficam na ordem da prova original. */
export interface BankItem {
  kind: 'banco'
  /** `assunto:número` */
  id: string
  group: string
  groupTitle: string
  area: AreaId
  q: ChoiceQuestion
}

export type ExamItemQ = PdeqItem | BankItem

/** Uma questão do banco já carregada, com o assunto a que pertence. */
export interface BankEntry {
  id: string
  chapter: { id: string; title: string; area: AreaId }
  q: ChoiceQuestion
}

/** Prefixo dos assuntos do banco no resumo por assunto (os ids podem coincidir com temas do PDEQ). */
export const BANK_GROUP = 'banco:'

/** Minutos sugeridos por questão: as de vestibular são mais longas. */
export const MINUTES = { pdeq: 2, banco: 3 } as const

export const examMinutes = (items: readonly ExamItemQ[]) => items.reduce((sum, item) => sum + MINUTES[item.kind], 0)

export const isBankId = (id: string) => id.includes(':')

export function optionTotal(item: ExamItemQ): number {
  return item.kind === 'pdeq' ? item.prepared.order.length : (item.q.opts?.length ?? item.q.nopts ?? 5)
}

/** Alternativa marcada (na ordem exibida) → índice original, que é o que fica guardado. */
export function toOriginal(item: ExamItemQ, displayed: number): number {
  return item.kind === 'pdeq' ? item.prepared.order[displayed] : displayed
}

/** Posição (na ordem exibida) da alternativa correta. */
export function correctDisplayed(item: ExamItemQ): number {
  return item.kind === 'pdeq' ? item.prepared.order.indexOf(item.prepared.question.answer) : item.q.ans
}

export interface MixedConfig {
  areas: AreaId[]
  count: number
  source: ExamSource
}

/**
 * Sorteia o simulado em rodízio entre os assuntos (temas do PDEQ e assuntos do
 * banco), para que nenhum assunto domine a prova.
 */
export function buildMixedExam(
  config: MixedConfig,
  topics: readonly Topic[],
  questions: readonly Question[],
  bank: readonly BankEntry[],
  rng: Rng = Math.random,
): ExamItemQ[] {
  const pools: ExamItemQ[][] = []
  if (config.source !== 'banco') {
    for (const t of topics) {
      if (!config.areas.includes(t.area)) continue
      pools.push(
        questions
          .filter((q) => q.topic === t.id)
          .map((q) => ({
            kind: 'pdeq' as const,
            id: q.id,
            group: t.id,
            groupTitle: t.title,
            area: t.area,
            prepared: prepareQuestion(q, rng),
          })),
      )
    }
  }
  if (config.source !== 'pdeq') {
    const byChapter = new Map<string, ExamItemQ[]>()
    for (const e of bank) {
      if (!config.areas.includes(e.chapter.area)) continue
      const list = byChapter.get(e.chapter.id) ?? []
      list.push({
        kind: 'banco',
        id: e.id,
        group: BANK_GROUP + e.chapter.id,
        groupTitle: e.chapter.title,
        area: e.chapter.area,
        q: e.q,
      })
      byChapter.set(e.chapter.id, list)
    }
    pools.push(...byChapter.values())
  }

  const shuffled = shuffle(
    pools.filter((p) => p.length),
    rng,
  ).map((p) => shuffle(p, rng))
  const picked: ExamItemQ[] = []
  while (picked.length < config.count && shuffled.some((p) => p.length)) {
    for (const pool of shuffled) {
      const item = pool.pop()
      if (item) picked.push(item)
      if (picked.length === config.count) break
    }
  }
  return shuffle(picked, rng)
}

export interface Gradable {
  answer: number
  group: string
}

export interface MixedScore {
  total: number
  correct: number
  blank: number
  score: number
  byGroup: Record<string, { total: number; correct: number }>
}

/** Corrige um simulado guardado. `find` devolve gabarito e assunto de cada questão. */
export function scoreMixed(exam: ExamRecord, find: (id: string) => Gradable | undefined): MixedScore {
  const byGroup: MixedScore['byGroup'] = {}
  let correct = 0
  let blank = 0
  for (const item of exam.items) {
    const g = find(item.questionId)
    if (!g) continue
    const t = (byGroup[g.group] ??= { total: 0, correct: 0 })
    t.total++
    if (item.chosen === null) blank++
    else if (item.chosen === g.answer) {
      correct++
      t.correct++
    }
  }
  const total = exam.items.length
  return { total, correct, blank, score: percent(correct, total), byGroup }
}
