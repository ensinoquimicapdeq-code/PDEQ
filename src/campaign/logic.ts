/** Regras das campanhas que não dependem do servidor (as mesmas da migração 0008). */
import type { ActivityKind } from '../classroom/types'
import { localDay } from '../olympiad/logic'

export const KINDS: Record<ActivityKind, string> = {
  palestra: 'Palestra',
  oficina: 'Oficina',
  seminario: 'Seminário',
  minicurso: 'Minicurso',
  mesa: 'Mesa-redonda',
  visita: 'Visita técnica',
  outro: 'Atividade',
}

export type CampaignPhase = 'soon' | 'open' | 'closed'

/** Dias são datas (AAAA-MM-DD) no horário de São Luís. */
export function campaignPhase(startsOn: string, endsOn: string, now: number): CampaignPhase {
  const today = localDay(now)
  if (today < startsOn) return 'soon'
  if (today > endsOn) return 'closed'
  return 'open'
}

const asDate = (day: string) => new Date(`${day}T12:00:00Z`)
const dayMonth = (day: string) => asDate(day).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })

/** "14 a 18/12", "14/12" (um dia só), "30/11 a 04/12". */
export function daysLabel(startsOn: string, endsOn: string): string {
  if (startsOn === endsOn) return dayMonth(startsOn)
  if (startsOn.slice(0, 7) === endsOn.slice(0, 7)) return `${startsOn.slice(8)} a ${dayMonth(endsOn)}`
  return `${dayMonth(startsOn)} a ${dayMonth(endsOn)}`
}

/** "segunda-feira, 14/12" */
export function weekdayLabel(day: string): string {
  const d = asDate(day)
  const week = d.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'UTC' })
  return `${week}, ${dayMonth(day)}`
}

/** "08:30" no horário de São Luís */
export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' })
}

/** Programação agrupada por dia, na ordem do horário. */
export function byDay<T extends { starts_at: string }>(items: T[]): Array<{ day: string; items: T[] }> {
  const groups = new Map<string, T[]>()
  for (const it of [...items].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    const day = localDay(it.starts_at)
    groups.set(day, [...(groups.get(day) ?? []), it])
  }
  return [...groups].map(([day, list]) => ({ day, items: list }))
}

export const minutesBetween = (starts: string, ends: string) => Math.round((Date.parse(ends) - Date.parse(starts)) / 60_000)

/** 90 -> "1 h 30 min", 120 -> "2 h", 45 -> "45 min" */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}

/** Primeira atividade (das já marcadas) que bate no horário desta. */
export function clashWith<T extends { id: string; starts_at: string; ends_at: string }>(target: T, others: T[]): T | undefined {
  return others.find((o) => o.id !== target.id && o.starts_at < target.ends_at && target.starts_at < o.ends_at)
}

export type ActivityState = 'open' | 'full' | 'started' | 'ended'

export function activityState(a: { starts_at: string; ends_at: string; capacity: number | null; taken: number }, now: number): ActivityState {
  if (now >= Date.parse(a.ends_at)) return 'ended'
  if (now >= Date.parse(a.starts_at)) return 'started'
  if (a.capacity !== null && a.taken >= a.capacity) return 'full'
  return 'open'
}

/** Relatório em CSV (separador ;, abre direto no Excel em português). */
export function reportCsv(rows: Array<{ name: string; class: string; signed: number; attended: number; minutes: number }>): string {
  const esc = (v: string | number) => {
    const s = String(v)
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [['Estudante', 'Turma', 'Inscrições', 'Presenças', 'Horas'].join(';')]
  for (const r of rows) {
    lines.push([r.name, r.class, r.signed, r.attended, (r.minutes / 60).toFixed(1).replace('.', ',')].map(esc).join(';'))
  }
  return '﻿' + lines.join('\r\n') + '\r\n'
}
