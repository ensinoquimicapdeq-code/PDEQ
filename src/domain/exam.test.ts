import { describe, expect, it } from 'vitest'
import type { ChoiceQuestion } from '../bank/types'
import { QUESTIONS, TOPICS } from '../content'
import {
  BANK_GROUP,
  buildMixedExam,
  correctDisplayed,
  examMinutes,
  optionTotal,
  scoreMixed,
  toOriginal,
  type BankEntry,
} from './exam'
import { seededRng } from './quiz'

const choice = (n: number, ans: number, opts = true): ChoiceQuestion => ({
  kind: 'multipla',
  n,
  src: 'ENEM',
  p: 1,
  stem: [{ t: `Questão ${n}` }],
  ...(opts ? { opts: ['a', 'b', 'c', 'd', 'e'] } : { nopts: 4 }),
  ans,
})

const bank: BankEntry[] = [
  ...[1, 2, 3, 4, 5, 6].map((n) => ({
    id: `termoquimica:${n}`,
    chapter: { id: 'termoquimica', title: 'Termoquímica', area: 'fisico-quimica' as const },
    q: choice(n, n % 5),
  })),
  ...[1, 2].map((n) => ({
    id: `isomeria:${n}`,
    chapter: { id: 'isomeria', title: 'Isomeria', area: 'organica' as const },
    q: choice(n, 1, false),
  })),
]

describe('simulado com o banco de vestibular', () => {
  it('só vestibulares: usa apenas o banco, das áreas escolhidas, em rodízio', () => {
    const items = buildMixedExam({ areas: ['fisico-quimica', 'organica'], count: 4, source: 'banco' }, TOPICS, QUESTIONS, bank, seededRng(1))
    expect(items).toHaveLength(4)
    expect(items.every((i) => i.kind === 'banco')).toBe(true)
    // rodízio: os dois assuntos aparecem, mesmo o grande tendo mais questões
    expect(new Set(items.map((i) => i.group))).toEqual(new Set([BANK_GROUP + 'termoquimica', BANK_GROUP + 'isomeria']))
    const only = buildMixedExam({ areas: ['organica'], count: 10, source: 'banco' }, TOPICS, QUESTIONS, bank, seededRng(2))
    expect(only.map((i) => i.id).sort()).toEqual(['isomeria:1', 'isomeria:2'])
  })

  it('as duas fontes juntas, sem repetir questão', () => {
    const items = buildMixedExam({ areas: ['fisico-quimica', 'organica'], count: 20, source: 'ambos' }, TOPICS, QUESTIONS, bank, seededRng(3))
    expect(items.some((i) => i.kind === 'pdeq')).toBe(true)
    expect(items.some((i) => i.kind === 'banco')).toBe(true)
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length)
    const pdeqOnly = buildMixedExam({ areas: ['fisico-quimica'], count: 5, source: 'pdeq' }, TOPICS, QUESTIONS, bank, seededRng(4))
    expect(pdeqOnly.every((i) => i.kind === 'pdeq')).toBe(true)
  })

  it('converte a alternativa exibida e corrige pelo índice original', () => {
    const items = buildMixedExam({ areas: ['fisico-quimica', 'organica'], count: 12, source: 'ambos' }, TOPICS, QUESTIONS, bank, seededRng(5))
    for (const item of items) {
      const right = correctDisplayed(item)
      const answer = item.kind === 'pdeq' ? item.prepared.question.answer : item.q.ans
      expect(toOriginal(item, right)).toBe(answer)
      expect(right).toBeLessThan(optionTotal(item))
    }
    const exam = {
      id: 'x',
      at: '',
      areas: [],
      durationSec: 0,
      items: items.map((item, i) => ({
        questionId: item.id,
        chosen: i === 0 ? null : i % 2 ? toOriginal(item, correctDisplayed(item)) : -1,
      })),
    }
    const byId = new Map(items.map((i) => [i.id, i]))
    const s = scoreMixed(exam, (id) => {
      const it = byId.get(id)!
      return { answer: toOriginal(it, correctDisplayed(it)), group: it.group }
    })
    expect(s.blank).toBe(1)
    expect(s.correct).toBe(items.filter((_, i) => i % 2 === 1).length)
    expect(Object.values(s.byGroup).reduce((n, g) => n + g.total, 0)).toBe(items.length)
  })

  it('tempo sugerido: 3 min nas de vestibular, 2 nas do PDEQ; alternativas em figura contam', () => {
    const items = buildMixedExam({ areas: ['organica'], count: 2, source: 'banco' }, TOPICS, QUESTIONS, bank, seededRng(6))
    expect(examMinutes(items)).toBe(6)
    expect(optionTotal(items[0])).toBe(4)
  })
})
