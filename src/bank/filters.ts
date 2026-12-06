import type { IndexRow, KindCode } from './types'
import type { Attempts } from './store'

export type Status = 'todas' | 'novas' | 'certas' | 'erradas'
export type FigureFilter = '' | 'com' | 'sem'

export interface Filters {
  chapters: string[]
  source: string
  kinds: KindCode[]
  status: Status
  figure: FigureFilter
  text: string
  page: number
}

export const PAGE_SIZE = 10

export const EMPTY_FILTERS: Filters = { chapters: [], source: '', kinds: [], status: 'todas', figure: '', text: '', page: 1 }

const KINDS: KindCode[] = ['m', 'v', 's', 'a']
const STATUSES: Status[] = ['todas', 'novas', 'certas', 'erradas']

const list = (value: string | null) => (value ? value.split(',').filter(Boolean) : [])

/** Lê os filtros do endereço da página (assim o link pode ser copiado e compartilhado). */
export function parseFilters(params: URLSearchParams, knownChapters: ReadonlySet<string>): Filters {
  const status = params.get('situacao') as Status | null
  const figure = params.get('figura')
  const page = Number.parseInt(params.get('pag') ?? '1', 10)
  return {
    chapters: list(params.get('assunto')).filter((id) => knownChapters.has(id)),
    source: params.get('inst') ?? '',
    kinds: list(params.get('tipo')).filter((k): k is KindCode => KINDS.includes(k as KindCode)),
    status: status && STATUSES.includes(status) ? status : 'todas',
    figure: figure === 'com' || figure === 'sem' ? figure : '',
    text: params.get('busca') ?? '',
    page: Number.isFinite(page) && page > 0 ? page : 1,
  }
}

export function serializeFilters(f: Filters): URLSearchParams {
  const params = new URLSearchParams()
  if (f.chapters.length) params.set('assunto', f.chapters.join(','))
  if (f.source) params.set('inst', f.source)
  if (f.kinds.length) params.set('tipo', f.kinds.join(','))
  if (f.status !== 'todas') params.set('situacao', f.status)
  if (f.figure) params.set('figura', f.figure)
  if (f.text.trim()) params.set('busca', f.text.trim())
  if (f.page > 1) params.set('pag', String(f.page))
  return params
}

/** Quantos filtros estão ligados (a página não conta). */
export function activeCount(f: Filters): number {
  return (
    f.chapters.length + f.kinds.length + (f.source ? 1 : 0) + (f.status !== 'todas' ? 1 : 0) + (f.figure ? 1 : 0) + (f.text.trim() ? 1 : 0)
  )
}

/** Minúsculas e sem acentos, para a busca não depender de digitar "ácido" com acento. */
export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** Todas as palavras digitadas precisam aparecer no texto. */
export function matchesText(haystack: string, query: string): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  return words.every((w) => haystack.includes(w))
}

export function applyFilters(
  rows: IndexRow[],
  f: Filters,
  attempts: Attempts,
  /** texto normalizado por questão; só é necessário quando há busca */
  texts?: ReadonlyMap<string, string>,
): IndexRow[] {
  const chapters = new Set(f.chapters)
  const kinds = new Set(f.kinds)
  const query = f.text.trim()
  return rows.filter((row) => {
    if (chapters.size && !chapters.has(row.chapter)) return false
    if (f.source && row.src !== f.source) return false
    if (kinds.size && !kinds.has(row.kind)) return false
    if (f.figure === 'com' && !row.figure) return false
    if (f.figure === 'sem' && row.figure) return false
    const attempt = attempts[row.id]
    if (f.status === 'novas' && attempt) return false
    if (f.status === 'certas' && attempt?.o !== 'c') return false
    if (f.status === 'erradas' && attempt?.o !== 'e') return false
    if (query && texts && !matchesText(texts.get(row.id) ?? '', query)) return false
    return true
  })
}

export const pageCount = (total: number) => Math.max(1, Math.ceil(total / PAGE_SIZE))

export const pageSlice = <T,>(rows: T[], page: number) => rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

/** Páginas que aparecem na paginação; 0 marca um salto ("…"). */
export function pageWindow(page: number, pages: number, radius = 1): number[] {
  const out: number[] = []
  for (let p = 1; p <= pages; p += 1) {
    if (p === 1 || p === pages || Math.abs(p - page) <= radius) out.push(p)
    else if (out[out.length - 1] !== 0) out.push(0)
  }
  return out
}
