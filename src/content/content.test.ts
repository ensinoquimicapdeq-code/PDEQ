import { describe, expect, it } from 'vitest'
import { AREAS, QUESTIONS, TOPICS, TOPIC_BY_ID, questionsOf } from './index'

describe('conteúdos', () => {
  it('cada tema tem id único, área válida e seções', () => {
    const ids = TOPICS.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    const areaIds = new Set(AREAS.map((a) => a.id))
    for (const t of TOPICS) {
      expect(areaIds.has(t.area), `área de ${t.id}`).toBe(true)
      expect(t.sections.length, `seções de ${t.id}`).toBeGreaterThan(0)
    }
  })

  it('cada área tem ao menos um tema', () => {
    for (const a of AREAS) expect(TOPICS.some((t) => t.area === a.id), a.id).toBe(true)
  })

  it('cada tema tem ao menos 5 questões', () => {
    for (const t of TOPICS) expect(questionsOf(t.id).length, t.id).toBeGreaterThanOrEqual(5)
  })
})

describe('questões', () => {
  it('têm id único', () => {
    const ids = QUESTIONS.map((q) => q.id)
    const repeated = ids.filter((id, i) => ids.indexOf(id) !== i)
    expect(repeated).toEqual([])
  })

  it.each(QUESTIONS.map((q) => [q.id, q] as const))('%s está bem formada', (_, q) => {
    expect(TOPIC_BY_ID.has(q.topic), `tema "${q.topic}" existe`).toBe(true)
    expect(q.options.length).toBeGreaterThanOrEqual(3)
    expect(q.answer).toBeGreaterThanOrEqual(0)
    expect(q.answer).toBeLessThan(q.options.length)
    expect(new Set(q.options).size, 'alternativas repetidas').toBe(q.options.length)
    expect(q.prompt.trim()).not.toBe('')
    expect(q.explanation.trim()).not.toBe('')
  })
})
