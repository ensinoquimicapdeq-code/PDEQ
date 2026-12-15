/** Regras do quiz ao vivo que não dependem do servidor: .csv, pontos e nomes. */

export interface QuizQuestion {
  prompt: string
  /** De 2 a 4 */
  options: string[]
  /** Índice da alternativa certa */
  answer: number
  /** De 5 a 120 */
  seconds: number
}

export const LETTERS = ['A', 'B', 'C', 'D'] as const
export const MIN_SECONDS = 5
export const MAX_SECONDS = 120
export const DEFAULT_SECONDS = 20
export const SECOND_CHOICES = [10, 20, 30, 45, 60, 90]
export const MAX_QUESTIONS = 50

export const emptyQuestion = (): QuizQuestion => ({ prompt: '', options: ['', '', '', ''], answer: 0, seconds: DEFAULT_SECONDS })

/** Mesma conta do servidor (answer_quiz): até 1000 pela rapidez, +100 por acerto seguido anterior (até +500). */
export function pointsFor(correct: boolean, ms: number, limitMs: number, previousStreak: number): number {
  if (!correct) return 0
  const t = Math.min(Math.max(ms, 0), limitMs)
  return Math.round(1000 - (500 * t) / limitMs) + Math.min(previousStreak, 5) * 100
}

/** "Ana Beatriz Lima" -> "Ana L.", como o servidor (short_name). */
export function shortName(full: string): string {
  const p = full.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return 'Estudante'
  if (p.length === 1) return p[0]
  return `${p[0]} ${p[p.length - 1][0].toUpperCase()}.`
}

/** Problemas de uma pergunta, em frases curtas (vazio: está pronta). */
export function questionProblems(q: QuizQuestion): string[] {
  const out: string[] = []
  const filled = q.options.map((o) => o.trim()).filter(Boolean)
  if (!q.prompt.trim()) out.push('escreva a pergunta')
  if (filled.length < 2) out.push('preencha pelo menos 2 alternativas')
  if (!q.options[q.answer]?.trim()) out.push('marque uma alternativa preenchida como certa')
  return out
}

/** Tira alternativas vazias e corrige o índice da certa. Use antes de salvar. */
export function compact(q: QuizQuestion): QuizQuestion {
  const kept = q.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o)
  return {
    prompt: q.prompt.trim(),
    options: kept.map((x) => x.o),
    answer: Math.max(0, kept.findIndex((x) => x.i === q.answer)),
    seconds: Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(q.seconds))),
  }
}

/* ------------------------------------------------------------------ */
/* .csv                                                                */
/* ------------------------------------------------------------------ */

export const CSV_HEADER = ['pergunta', 'a', 'b', 'c', 'd', 'correta', 'tempo']

/** Modelo para baixar. Ponto e vírgula, como o Excel em português salva. */
export function csvTemplate(): string {
  const rows = [
    CSV_HEADER,
    ['Qual é o grupo funcional dos álcoois?', 'Hidroxila (–OH) em carbono saturado', 'Carbonila', 'Carboxila', 'Amino', 'A', '20'],
    ['Quantos carbonos indica o prefixo "but"?', '2', '3', '4', '5', 'C', '15'],
    ['O benzeno é um hidrocarboneto aromático.', 'Verdadeiro', 'Falso', '', '', 'A', '10'],
  ]
  return rows.map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n'
}

const csvCell = (v: string) => (/[;",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

/** Lê o arquivo em UTF-8; se não for, tenta o padrão do Excel no Windows. */
export function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

/** Separa linhas e células respeitando aspas (com "" dentro). */
export function splitCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const firstLine = src.split(/\r?\n/, 1)[0] ?? ''
  const count = (c: string) => firstLine.split(c).length - 1
  const sep = [';', '\t', ','].reduce((best, c) => (count(c) > count(best) ? c : best), ';')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === sep) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim()))
}

export interface CsvResult {
  questions: QuizQuestion[]
  /** "Linha 4: ..." */
  errors: string[]
}

const norm = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

/**
 * Colunas: pergunta; A; B; C; D; correta (letra ou número); tempo (segundos, opcional).
 * O cabeçalho é opcional. C e D podem ficar vazias.
 */
export function parseQuizCsv(text: string): CsvResult {
  const rows = splitCsv(text)
  const questions: QuizQuestion[] = []
  const errors: string[] = []
  let start = 0
  if (rows[0] && /^(pergunta|questao|enunciado)/.test(norm(rows[0][0] ?? ''))) start = 1
  for (let r = start; r < rows.length; r++) {
    const line = r + 1
    const cells = rows[r].map((c) => c.trim())
    const [prompt = '', a = '', b = '', c = '', d = '', right = '', time = ''] = cells
    const options = [a, b, c, d]
    const problems: string[] = []
    if (!prompt) problems.push('falta a pergunta')
    if (options.filter(Boolean).length < 2) problems.push('precisa de pelo menos 2 alternativas')
    const key = norm(right)
    let answer = /^[a-d]$/.test(key) ? key.charCodeAt(0) - 97 : /^[1-4]$/.test(key) ? Number(key) - 1 : -1
    if (answer < 0) problems.push('a coluna "correta" precisa ser A, B, C ou D')
    else if (!options[answer]) problems.push(`a alternativa ${LETTERS[answer]} marcada como certa está vazia`)
    let seconds = DEFAULT_SECONDS
    if (time) {
      const n = Number(time.replace(',', '.'))
      if (!Number.isFinite(n) || n < MIN_SECONDS || n > MAX_SECONDS) problems.push(`o tempo deve ir de ${MIN_SECONDS} a ${MAX_SECONDS} segundos`)
      else seconds = Math.round(n)
    }
    if (prompt.length > 400) problems.push('a pergunta passa de 400 caracteres')
    if (options.some((o) => o.length > 160)) problems.push('alguma alternativa passa de 160 caracteres')
    if (problems.length) {
      errors.push(`Linha ${line}: ${problems.join('; ')}.`)
      continue
    }
    if (answer < 0) answer = 0
    questions.push(compact({ prompt, options, answer, seconds }))
  }
  if (!rows.length) errors.push('O arquivo está vazio.')
  if (questions.length > MAX_QUESTIONS) {
    errors.push(`Só cabem ${MAX_QUESTIONS} perguntas; as demais ficaram de fora.`)
    questions.length = MAX_QUESTIONS
  }
  return { questions, errors }
}

/** Pergunta do banco do PDEQ (4 alternativas) virando pergunta de quiz. */
export function fromBank(q: { prompt: string; options: string[]; answer: number }, seconds = 30): QuizQuestion | null {
  if (q.options.length < 2 || q.options.length > 4) return null
  const strip = (s: string) => s.replace(/\*\*/g, '')
  return { prompt: strip(q.prompt).slice(0, 400), options: q.options.map((o) => strip(o).slice(0, 160)), answer: q.answer, seconds }
}
