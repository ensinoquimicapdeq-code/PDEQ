import { describe, expect, it } from 'vitest'
import { displayName, localDay, nextQuestion, phaseLabel, phaseOf, pointsFor, streakFrom } from './logic'

describe('olimpíadas', () => {
  it('nome com um sobrenome', () => {
    expect(displayName('  Ana Beatriz  Lima ')).toBe('Ana Lima')
    expect(displayName('Davi')).toBe('Davi')
    expect(displayName('')).toBe('Estudante')
  })

  it('dia no horário de São Luís (UTC-3)', () => {
    expect(localDay('2026-12-15T02:00:00Z')).toBe('2026-12-14')
    expect(localDay('2026-12-15T03:30:00Z')).toBe('2026-12-15')
  })

  it('ofensiva conta dias seguidos até hoje ou ontem', () => {
    expect(streakFrom(['2026-12-14', '2026-12-13', '2026-12-11'], '2026-12-14')).toBe(2)
    expect(streakFrom(['2026-12-13', '2026-12-12'], '2026-12-14')).toBe(2)
    expect(streakFrom(['2026-12-12'], '2026-12-14')).toBe(0)
    expect(streakFrom(['2026-03-01', '2026-02-28'], '2026-03-01')).toBe(2)
    expect(streakFrom([], '2026-12-14')).toBe(0)
  })

  it('pontos: 100 por acerto e bônus por acertos seguidos', () => {
    expect(pointsFor(true, 0)).toBe(100)
    expect(pointsFor(true, 2)).toBe(140)
    expect(pointsFor(true, 9)).toBe(200)
    expect(pointsFor(false, 4)).toBe(0)
  })

  it('situação e rótulo da fase', () => {
    const now = Date.parse('2026-12-14T15:00:00Z')
    expect(phaseOf('2026-12-15T10:00:00Z', '2026-12-20T10:00:00Z', now)).toBe('soon')
    expect(phaseOf('2026-12-10T10:00:00Z', '2026-12-20T10:00:00Z', now)).toBe('open')
    expect(phaseOf('2026-12-01T10:00:00Z', '2026-12-10T10:00:00Z', now)).toBe('closed')
    expect(phaseLabel('2026-12-10T10:00:00Z', '2026-12-20T10:00:00Z', now)).toBe('termina em 6 dias')
    expect(phaseLabel('2026-12-10T10:00:00Z', '2026-12-14T23:00:00Z', now)).toBe('termina hoje')
    expect(phaseLabel('2026-12-15T12:00:00Z', '2026-12-20T10:00:00Z', now)).toBe('começa amanhã')
    expect(phaseLabel('2026-12-01T10:00:00Z', '2026-12-10T10:00:00Z', now)).toBe('encerrada em 10/12')
  })

  it('continua da primeira questão sem resposta', () => {
    expect(nextQuestion(['a', 'b', 'c'], ['a', 'c'])).toBe(1)
    expect(nextQuestion(['a', 'b'], ['a', 'b'])).toBe(-1)
  })
})
