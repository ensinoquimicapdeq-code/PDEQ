import type { BankQuestion, Block, Chapter, IndexRow, KindCode } from './types'
import { questionId } from './types'
import { normalize } from './filters'

interface RawIndex {
  chapters: Chapter[]
  questions: Array<[chapter: string, n: number, src: string, kind: KindCode, figure: 0 | 1]>
}

const raw = Object.values(import.meta.glob<RawIndex>('./index.json', { eager: true, import: 'default' }))[0]

export const CHAPTERS: Chapter[] = raw.chapters
export const CHAPTER_BY_ID: Record<string, Chapter> = Object.fromEntries(CHAPTERS.map((c) => [c.id, c]))

export const INDEX: IndexRow[] = raw.questions.map(([chapter, n, src, kind, figure]) => ({
  id: questionId(chapter, n),
  chapter,
  n,
  src,
  kind,
  figure: figure === 1,
}))

/** Instituições, da que tem mais questões para a que tem menos. */
export const SOURCES: Array<{ name: string; count: number }> = (() => {
  const count = new Map<string, number>()
  for (const row of INDEX) count.set(row.src, (count.get(row.src) ?? 0) + 1)
  return [...count].map(([name, n]) => ({ name, count: n })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
})()

const loaders = import.meta.glob<BankQuestion[]>('./chapters/*.json', { import: 'default' })
const cache = new Map<string, Promise<BankQuestion[]>>()

/** Carrega (uma vez) as questões de um assunto. */
export function loadChapter(id: string): Promise<BankQuestion[]> {
  let promise = cache.get(id)
  if (!promise) {
    const loader = loaders[`./chapters/${id}.json`]
    promise = loader ? loader() : Promise.reject(new Error(`Assunto desconhecido: ${id}`))
    promise.catch(() => cache.delete(id))
    cache.set(id, promise)
  }
  return promise
}

export type Loaded = Map<string, BankQuestion>

const groups = new Map<string, Promise<Loaded>>()

/** Identifica um conjunto de assuntos, em qualquer ordem. */
export const groupKey = (ids: string[]) => [...new Set(ids)].sort().join('|')

/** Carrega vários assuntos; o mesmo conjunto devolve sempre a mesma promessa. */
export function loadChapters(ids: string[]): Promise<Loaded> {
  const key = groupKey(ids)
  let promise = groups.get(key)
  if (!promise) {
    const sorted = key ? key.split('|') : []
    promise = Promise.all(sorted.map((id) => loadChapter(id).then((qs) => [id, qs] as const))).then((parts) => {
      const map: Loaded = new Map()
      for (const [id, qs] of parts) for (const q of qs) map.set(questionId(id, q.n), q)
      return map
    })
    promise.catch(() => groups.delete(key))
    groups.set(key, promise)
  }
  return promise
}

export const loadAll = () => loadChapters(CHAPTERS.map((c) => c.id))

let searchIndex: Promise<ReadonlyMap<string, string>> | undefined

/** Texto de todas as questões, já sem acentos, para a busca. Só é montado quando alguém busca. */
export function loadSearchIndex(): Promise<ReadonlyMap<string, string>> {
  if (!searchIndex) {
    const promise = loadAll().then((all) => {
      const texts = new Map<string, string>()
      for (const [id, q] of all) texts.set(id, normalize(`${q.src} ${searchableText(q)}`))
      return texts
    })
    promise.catch(() => {
      searchIndex = undefined
    })
    searchIndex = promise
  }
  return searchIndex
}

/** Endereço de uma figura do banco. */
export const figureUrl = (img: string) => `${import.meta.env.BASE_URL}banco/${img}`

/** Texto puro de uma lista de blocos (sem marcação nem figuras). */
export function plainText(blocks: Block[] | undefined): string {
  if (!blocks) return ''
  return blocks
    .map((b) => ('t' in b ? b.t.replace(/<\/?su[bp]>/g, '') : ''))
    .filter(Boolean)
    .join(' ')
}

/** Tudo que dá para buscar numa questão: enunciado, texto de apoio e alternativas. */
export function searchableText(q: BankQuestion): string {
  const parts = [plainText(q.ctx), plainText(q.stem)]
  if (q.kind === 'multipla' && q.opts) parts.push(q.opts.join(' ').replace(/<\/?su[bp]>/g, ''))
  return parts.join(' ')
}
