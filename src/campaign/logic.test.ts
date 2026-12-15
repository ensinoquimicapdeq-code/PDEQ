import { describe, expect, it } from 'vitest'
import { activityState, byDay, campaignPhase, clashWith, daysLabel, duration, reportCsv } from './logic'

const at = (s: string) => new Date(s).toISOString()

describe('campanhas', () => {
  it('fase da campanha pelos dias de São Luís', () => {
    // 01:00 UTC do dia 15 ainda é dia 14 em São Luís (UTC-3)
    expect(campaignPhase('2026-12-15', '2026-12-18', Date.parse('2026-12-15T01:00:00Z'))).toBe('soon')
    expect(campaignPhase('2026-12-15', '2026-12-18', Date.parse('2026-12-15T12:00:00Z'))).toBe('open')
    expect(campaignPhase('2026-12-15', '2026-12-18', Date.parse('2026-12-19T12:00:00Z'))).toBe('closed')
  })

  it('rótulo dos dias', () => {
    expect(daysLabel('2026-12-14', '2026-12-18')).toBe('14 a 18/12')
    expect(daysLabel('2026-12-14', '2026-12-14')).toBe('14/12')
    expect(daysLabel('2026-11-30', '2026-12-04')).toBe('30/11 a 04/12')
  })

  it('agrupa a programação por dia', () => {
    const items = [
      { id: 'b', starts_at: at('2026-12-15T13:00:00Z') },
      { id: 'a', starts_at: at('2026-12-14T12:00:00Z') },
      { id: 'c', starts_at: at('2026-12-15T02:00:00Z') }, // 23h do dia 14 em São Luís
    ]
    const days = byDay(items)
    expect(days.map((d) => d.day)).toEqual(['2026-12-14', '2026-12-15'])
    expect(days[0].items.map((x) => x.id)).toEqual(['a', 'c'])
  })

  it('duração e choque de horário', () => {
    expect(duration(90)).toBe('1 h 30 min')
    expect(duration(120)).toBe('2 h')
    expect(duration(45)).toBe('45 min')
    const a = { id: 'a', starts_at: at('2026-12-14T12:00:00Z'), ends_at: at('2026-12-14T14:00:00Z') }
    const b = { id: 'b', starts_at: at('2026-12-14T13:00:00Z'), ends_at: at('2026-12-14T15:00:00Z') }
    const c = { id: 'c', starts_at: at('2026-12-14T14:00:00Z'), ends_at: at('2026-12-14T15:00:00Z') }
    expect(clashWith(b, [a])?.id).toBe('a')
    expect(clashWith(c, [a])).toBeUndefined()
  })

  it('estado da atividade', () => {
    const a = { starts_at: at('2026-12-14T12:00:00Z'), ends_at: at('2026-12-14T14:00:00Z'), capacity: 2, taken: 2 }
    expect(activityState(a, Date.parse('2026-12-14T11:00:00Z'))).toBe('full')
    expect(activityState({ ...a, capacity: null }, Date.parse('2026-12-14T11:00:00Z'))).toBe('open')
    expect(activityState(a, Date.parse('2026-12-14T13:00:00Z'))).toBe('started')
    expect(activityState(a, Date.parse('2026-12-14T15:00:00Z'))).toBe('ended')
  })

  it('relatório em CSV para o Excel', () => {
    const csv = reportCsv([{ name: 'Ana; Lima', class: 'Química I', signed: 2, attended: 1, minutes: 90 }])
    expect(csv.startsWith('﻿Estudante;Turma')).toBe(true)
    expect(csv).toContain('"Ana; Lima";Química I;2;1;1,5')
  })
})
