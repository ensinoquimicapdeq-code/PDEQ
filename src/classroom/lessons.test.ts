import { describe, expect, it } from 'vitest'
import { pendingFor, shortDate, weekStart } from './lessons'
import type { Lesson } from './types'

const lesson = (id: string, kind: Lesson['kind'], held_on: string, closes_at: string): Lesson => ({
  id, class_id: 'c', kind, title: id, held_on, closes_at, created_at: '2026-12-01T00:00:00Z',
})

describe('weekStart', () => {
  it('volta para a segunda-feira', () => {
    expect(weekStart(new Date('2026-12-14T08:00:00-03:00'))).toBe('2026-12-14') // segunda
    expect(weekStart(new Date('2026-12-20T22:00:00-03:00'))).toBe('2026-12-14') // domingo à noite
    expect(weekStart(new Date('2027-01-01T12:00:00-03:00'))).toBe('2026-12-28') // vira o ano
    // 01h de segunda em UTC ainda é domingo em São Luís: a semana não vira antes da hora
    expect(weekStart(new Date('2026-12-21T01:00:00Z'))).toBe('2026-12-14')
  })
  it('formata a data curta', () => expect(shortDate('2026-12-14')).toBe('14/12'))
})

describe('pendingFor', () => {
  const now = new Date(2026, 11, 16, 10).getTime()
  const lessons = [
    lesson('aberta', 'aula', '2026-12-15', '2026-12-22T00:00:00Z'),
    lesson('fechada', 'aula', '2026-12-01', '2026-12-08T00:00:00Z'),
    lesson('semana', 'semana', '2026-12-14', '2026-12-21T03:00:00Z'),
  ]
  it('conta aulas abertas sem voto e a opinião da semana', () => {
    const p = pendingFor(lessons, [], now)
    expect(p.lessonsToRate.map((l) => l.id)).toEqual(['aberta'])
    expect(p.weekDone).toBe(false)
    expect(p.count).toBe(2)
  })
  it('some depois de votar', () => {
    expect(pendingFor(lessons, ['aberta', 'semana'], now).count).toBe(0)
  })
})
