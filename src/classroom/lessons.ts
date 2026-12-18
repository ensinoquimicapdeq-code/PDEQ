/** Avaliação da aula e opinião da semana: critérios e contas sem tela. */
import type { Lesson } from './types'

export interface Criterion {
  key: string
  label: string
}

/** Perguntas para o aluno (anônimo). As chaves batem com supabase/migrations/0005_avaliacoes.sql. */
export const LESSON_CRITERIA: Criterion[] = [
  { key: 'clareza', label: 'Entendi a explicação' },
  { key: 'interesse', label: 'A aula prendeu minha atenção' },
  { key: 'ritmo', label: 'O ritmo foi bom para mim' },
]
export const WEEK_CRITERIA: Criterion[] = [{ key: 'geral', label: 'Como foi a sua semana de Química?' }]

/** Autoavaliação do professor e avaliação da turma. */
export const SELF_CRITERIA: Criterion[] = [
  { key: 'planejamento', label: 'Planejamento' },
  { key: 'explicacao', label: 'Clareza da explicação' },
  { key: 'tempo', label: 'Uso do tempo' },
]
export const CLASS_CRITERIA: Criterion[] = [
  { key: 'participacao', label: 'Participação' },
  { key: 'atencao', label: 'Atenção' },
  { key: 'aprendizagem', label: 'Aprendizagem aparente' },
]

export const SCALE: Array<{ value: number; face: string; label: string }> = [
  { value: 1, face: '😣', label: 'Muito ruim' },
  { value: 2, face: '🙁', label: 'Ruim' },
  { value: 3, face: '😐', label: 'Mais ou menos' },
  { value: 4, face: '🙂', label: 'Bom' },
  { value: 5, face: '🤩', label: 'Muito bom' },
]

const pad = (n: number) => String(n).padStart(2, '0')
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Segunda-feira da semana de `d` no horário de São Luís, em AAAA-MM-DD, como o servidor calcula. */
export function weekStart(d: Date): string {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(d)
  const monday = new Date(`${day}T12:00:00Z`)
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7))
  return monday.toISOString().slice(0, 10)
}

/** "2026-12-14" → "14/12" */
export const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

export function isOpen(l: Lesson, now: number): boolean {
  return Date.parse(l.closes_at) > now
}

/** O que falta o aluno responder: aulas abertas sem voto e a opinião desta semana. */
export function pendingFor(lessons: Lesson[], votes: string[], now: number) {
  const voted = new Set(votes)
  const thisWeek = weekStart(new Date(now))
  const lessonsToRate = lessons.filter((l) => l.kind === 'aula' && isOpen(l, now) && !voted.has(l.id))
  const weekDone = lessons.some((l) => l.kind === 'semana' && l.held_on === thisWeek && voted.has(l.id))
  return { lessonsToRate, weekDone, count: lessonsToRate.length + (weekDone ? 0 : 1) }
}
