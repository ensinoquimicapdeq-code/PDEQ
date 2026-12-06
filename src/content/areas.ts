import type { Area, AreaId } from './types'

export const AREAS: Area[] = [
  {
    id: 'geral',
    name: 'Química Geral',
    short: 'Geral',
    description: 'Átomos, tabela periódica, ligações, funções inorgânicas, reações e cálculos.',
  },
  {
    id: 'fisico-quimica',
    name: 'Físico-Química',
    short: 'Físico-Química',
    description: 'Soluções, energia das reações, velocidade, equilíbrio e pH.',
  },
  {
    id: 'organica',
    name: 'Química Orgânica',
    short: 'Orgânica',
    description: 'Cadeias carbônicas, funções orgânicas e isomeria.',
  },
  {
    id: 'laboratorio',
    name: 'Laboratório',
    short: 'Laboratório',
    description: 'Vidrarias, técnicas de separação e segurança na bancada.',
  },
]

export const AREA_BY_ID = Object.fromEntries(AREAS.map((a) => [a.id, a])) as Record<AreaId, Area>
