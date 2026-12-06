import { beforeEach, describe, expect, it } from 'vitest'
import { CHAPTERS, CHAPTER_BY_ID, INDEX, SOURCES, loadAll, loadChapter, loadSearchIndex, plainText } from './catalog'
import {
  EMPTY_FILTERS,
  PAGE_SIZE,
  activeCount,
  applyFilters,
  matchesText,
  normalize,
  pageCount,
  pageSlice,
  pageWindow,
  parseFilters,
  serializeFilters,
  type Filters,
} from './filters'
import { correctParts, gradeChoice, gradeItems, gradeSum, itemLabels, optionCount, sumExpression, sumParts } from './grade'
import { clearAttempts, getAttempts, recordAttempt, tally } from './store'
import { KIND_CODE, questionId, type BankQuestion, type Block, type ChoiceQuestion, type SumQuestion, type TrueFalseQuestion } from './types'

// Só os nomes dos arquivos: nada é carregado.
const FIGURES = new Set(Object.keys(import.meta.glob('../../public/banco/**/*.webp')).map((path) => path.replace('../../public/banco/', '')))

const KNOWN = new Set(CHAPTERS.map((c) => c.id))
const blocksOf = (q: BankQuestion): Block[] => [...q.stem, ...(q.ctx ?? []), ...(q.kind === 'aberta' ? q.ans : [])]
const where = (id: string) => `questão ${id}`

describe('dados do banco', () => {
  it('o índice bate com os assuntos', () => {
    expect(CHAPTERS.length).toBeGreaterThan(20)
    expect(INDEX.length).toBe(CHAPTERS.reduce((sum, c) => sum + c.count, 0))
    for (const chapter of CHAPTERS) {
      expect(INDEX.filter((row) => row.chapter === chapter.id).length, chapter.id).toBe(chapter.count)
    }
    expect(new Set(INDEX.map((row) => row.id)).size).toBe(INDEX.length)
    expect(SOURCES.reduce((sum, s) => sum + s.count, 0)).toBe(INDEX.length)
  })

  it('cada linha do índice tem a questão correspondente', async () => {
    const all = await loadAll()
    expect(all.size).toBe(INDEX.length)
    for (const row of INDEX) {
      const q = all.get(row.id)
      expect(q, where(row.id)).toBeDefined()
      if (!q) continue
      expect(KIND_CODE[q.kind], where(row.id)).toBe(row.kind)
      expect(q.src, where(row.id)).toBe(row.src)
      expect(q.stem.length, where(row.id)).toBeGreaterThan(0)
    }
  })

  it('os assuntos vêm na ordem das questões, sem número repetido', async () => {
    for (const chapter of CHAPTERS) {
      const numbers = (await loadChapter(chapter.id)).map((q) => q.n)
      expect(new Set(numbers).size, chapter.id).toBe(numbers.length)
      expect(numbers, chapter.id).toEqual([...numbers].sort((a, b) => a - b))
    }
  })

  it('o gabarito cabe no formato de cada questão', async () => {
    for (const [id, q] of await loadAll()) {
      if (q.kind === 'multipla') {
        const count = optionCount(q)
        expect(count, where(id)).toBeGreaterThanOrEqual(4)
        expect(count, where(id)).toBeLessThanOrEqual(5)
        expect(q.ans, where(id)).toBeGreaterThanOrEqual(0)
        expect(q.ans, where(id)).toBeLessThan(count)
        // As alternativas estão em texto ou numa figura, nunca nos dois.
        expect(Boolean(q.opts) !== Boolean(q.nopts), where(id)).toBe(true)
        if (q.nopts) expect(q.stem.some((b) => 'img' in b && b.alt === 1), where(id)).toBe(true)
      } else if (q.kind === 'vf') {
        expect(q.ans.length, where(id)).toBeGreaterThan(1)
        expect(q.ans.every((v) => v === 0 || v === 1), where(id)).toBe(true)
        if (q.items) {
          expect(q.items.length, where(id)).toBe(q.ans.length)
          for (const i of q.items) expect('t' in q.stem[i], where(id)).toBe(true)
        }
      } else if (q.kind === 'soma') {
        expect(q.ans, where(id)).toBeGreaterThan(0)
        const parts = correctParts(q)
        expect(parts.reduce((a, b) => a + b, 0), where(id)).toBe(q.ans)
        if (q.vals || q.items) {
          expect(q.vals?.length, where(id)).toBe(q.items?.length)
          for (const i of q.items ?? []) expect('t' in q.stem[i], where(id)).toBe(true)
          for (const part of parts) expect(q.vals, where(id)).toContain(part)
        }
      } else {
        expect(q.ans.length, where(id)).toBeGreaterThan(0)
      }
    }
  })

  it('toda figura citada existe e tem tamanho', async () => {
    expect(FIGURES.size).toBeGreaterThan(100)
    const used = new Set<string>()
    for (const [id, q] of await loadAll()) {
      for (const block of blocksOf(q)) {
        if (!('img' in block)) continue
        expect(FIGURES.has(block.img), `${where(id)}: ${block.img}`).toBe(true)
        expect(block.w, where(id)).toBeGreaterThan(0)
        expect(block.h, where(id)).toBeGreaterThan(0)
        used.add(block.img)
      }
    }
    // Nenhuma figura sobrando em public/banco.
    expect([...FIGURES].filter((file) => !used.has(file))).toEqual([])
  })

  it('o índice marca certo quais questões têm figura', async () => {
    const all = await loadAll()
    for (const row of INDEX) {
      const q = all.get(row.id)
      if (!q) continue
      const hasFigure = [...q.stem, ...(q.ctx ?? [])].some((b) => 'img' in b)
      expect(row.figure, where(row.id)).toBe(hasFigure)
    }
  })

  it('o texto só usa marcação de subscrito e sobrescrito, sempre fechada', async () => {
    for (const [id, q] of await loadAll()) {
      const texts = blocksOf(q).flatMap((b) => ('t' in b ? [b.t] : []))
      if (q.kind === 'multipla' && q.opts) texts.push(...q.opts)
      for (const text of texts) {
        expect(text.trim(), where(id)).not.toBe('')
        const rest = text.replace(/<(su[bp])>[^<]*<\/\1>/g, '')
        expect(rest.includes('<su') || rest.includes('</su'), `${where(id)}: ${text}`).toBe(false)
      }
    }
  })

  it('a busca cobre todas as questões', async () => {
    const texts = await loadSearchIndex()
    expect(texts.size).toBe(INDEX.length)
    const hits = INDEX.filter((row) => matchesText(texts.get(row.id) ?? '', 'acido sulfurico'))
    expect(hits.length).toBeGreaterThan(5)
  })
})

describe('correção', () => {
  const choice: ChoiceQuestion = { n: 1, src: 'X', p: 1, kind: 'multipla', stem: [{ t: 'a' }], opts: ['1', '2', '3', '4'], ans: 2 }
  const items: TrueFalseQuestion = { n: 2, src: 'X', p: 1, kind: 'vf', stem: [{ t: 'a' }], labels: 'CE', ans: [1, 0, 1] }
  const sum: SumQuestion = { n: 3, src: 'X', p: 1, kind: 'soma', stem: [{ t: 'a' }], ans: 18 }

  it('múltipla escolha', () => {
    expect(optionCount(choice)).toBe(4)
    expect(optionCount({ ...choice, opts: undefined, nopts: 5 })).toBe(5)
    expect(gradeChoice(choice, 2)).toBe(true)
    expect(gradeChoice(choice, 0)).toBe(false)
  })

  it('certo ou errado só vale com todos os itens certos', () => {
    expect(gradeItems(items, [1, 0, 1])).toEqual({ right: 3, total: 3, correct: true })
    expect(gradeItems(items, [1, 1, 1])).toEqual({ right: 2, total: 3, correct: false })
    expect(gradeItems(items, [1, null, null]).right).toBe(1)
    expect(itemLabels(items)).toEqual(['C', 'E'])
    expect(itemLabels({ ...items, labels: 'VF' })).toEqual(['V', 'F'])
  })

  it('somatória', () => {
    expect(sumParts(18)).toEqual([2, 16])
    expect(sumParts(63)).toEqual([1, 2, 4, 8, 16, 32])
    expect(gradeSum(sum, 18)).toBe(true)
    expect(gradeSum(sum, 2)).toBe(false)
    expect(sumExpression(sum)).toBe('02 + 16 = 18')
    expect(correctParts({ ...sum, ans: 7, parts: [1, 2, 4] })).toEqual([1, 2, 4])
  })
})

describe('filtros', () => {
  const some = INDEX[0]
  const filters = (patch: Partial<Filters>): Filters => ({ ...EMPTY_FILTERS, ...patch })

  it('vão e voltam pelo endereço da página', () => {
    const f = filters({ chapters: ['termoquimica', 'isomeria'], source: 'Fuvest-SP', kinds: ['m', 's'], status: 'erradas', figure: 'com', text: 'entalpia', page: 3 })
    expect(parseFilters(serializeFilters(f), KNOWN)).toEqual(f)
    expect(serializeFilters(EMPTY_FILTERS).toString()).toBe('')
    expect(activeCount(f)).toBe(8)
    expect(activeCount(EMPTY_FILTERS)).toBe(0)
  })

  it('ignoram valores desconhecidos no endereço', () => {
    const f = parseFilters(new URLSearchParams('assunto=nao-existe,termoquimica&tipo=z,m&situacao=x&figura=y&pag=-2'), KNOWN)
    expect(f).toEqual(filters({ chapters: ['termoquimica'], kinds: ['m'] }))
  })

  it('separam por assunto, instituição, tipo e figura', () => {
    expect(applyFilters(INDEX, EMPTY_FILTERS, {})).toHaveLength(INDEX.length)
    const byChapter = applyFilters(INDEX, filters({ chapters: ['termoquimica'] }), {})
    expect(byChapter).toHaveLength(CHAPTER_BY_ID.termoquimica.count)
    const bySource = applyFilters(INDEX, filters({ source: SOURCES[0].name }), {})
    expect(bySource).toHaveLength(SOURCES[0].count)
    expect(applyFilters(INDEX, filters({ kinds: ['a'] }), {}).every((row) => row.kind === 'a')).toBe(true)
    const withFigure = applyFilters(INDEX, filters({ figure: 'com' }), {})
    const without = applyFilters(INDEX, filters({ figure: 'sem' }), {})
    expect(withFigure.length + without.length).toBe(INDEX.length)
    expect(withFigure.every((row) => row.figure)).toBe(true)
  })

  it('separam por situação', () => {
    const other = INDEX[1]
    const attempts = { [some.id]: { o: 'c' as const, at: 1, n: 1 }, [other.id]: { o: 'e' as const, at: 1, n: 2 } }
    expect(applyFilters(INDEX, filters({ status: 'novas' }), attempts)).toHaveLength(INDEX.length - 2)
    expect(applyFilters(INDEX, filters({ status: 'certas' }), attempts).map((r) => r.id)).toEqual([some.id])
    expect(applyFilters(INDEX, filters({ status: 'erradas' }), attempts).map((r) => r.id)).toEqual([other.id])
  })

  it('buscam sem depender de acento ou maiúscula', () => {
    expect(normalize('Ácido Sulfúrico')).toBe('acido sulfurico')
    expect(matchesText(normalize('O ácido sulfúrico é forte'), 'ACIDO forte')).toBe(true)
    expect(matchesText(normalize('O ácido sulfúrico é forte'), 'acido fraco')).toBe(false)
    const texts = new Map([[some.id, normalize('entalpia de formação')]])
    expect(applyFilters(INDEX, filters({ text: 'Entalpia' }), {}, texts).map((r) => r.id)).toEqual([some.id])
  })

  it('paginam', () => {
    expect(pageCount(0)).toBe(1)
    expect(pageCount(PAGE_SIZE)).toBe(1)
    expect(pageCount(PAGE_SIZE + 1)).toBe(2)
    expect(pageSlice(INDEX, 2)[0]).toBe(INDEX[PAGE_SIZE])
    expect(pageWindow(1, 1)).toEqual([1])
    expect(pageWindow(1, 5)).toEqual([1, 2, 0, 5])
    expect(pageWindow(7, 20)).toEqual([1, 0, 6, 7, 8, 0, 20])
    expect(pageWindow(20, 20)).toEqual([1, 0, 19, 20])
  })
})

describe('histórico de respostas', () => {
  beforeEach(() => clearAttempts())

  it('guarda a última tentativa e conta quantas foram', () => {
    const id = questionId('termoquimica', 3)
    recordAttempt(id, false, 100)
    recordAttempt(id, true, 200)
    expect(getAttempts()[id]).toEqual({ o: 'c', at: 200, n: 2 })
  })

  it('soma resolvidas e acertos', () => {
    const rows = INDEX.slice(0, 4)
    recordAttempt(rows[0].id, true)
    recordAttempt(rows[1].id, true)
    recordAttempt(rows[2].id, false)
    expect(tally(rows, getAttempts())).toEqual({ total: 4, solved: 3, right: 2, score: 67 })
    expect(tally(rows, {})).toEqual({ total: 4, solved: 0, right: 0, score: 0 })
  })
})

describe('texto das questões', () => {
  it('sai sem marcação nem figuras', () => {
    expect(plainText([{ t: 'H<sub>2</sub>O e Ca<sup>2+</sup>' }, { img: 'x/1.webp', w: 10, h: 10 }, { t: 'fim' }])).toBe('H2O e Ca2+ fim')
    expect(plainText(undefined)).toBe('')
  })
})
