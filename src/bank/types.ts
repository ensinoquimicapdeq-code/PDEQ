import type { AreaId } from '../content'

/**
 * Banco de questões de vestibular (coletânea UNO – Química).
 * Os dados ficam em `chapters/*.json`, gerados a partir do PDF pelos scripts em `scripts/banco`.
 */

/** Um pedaço do enunciado: parágrafo (com <sub>/<sup>) ou figura recortada do original. */
export type Block =
  | { t: string; /** citação de texto de apoio */ q?: 1; /** equação em linha própria */ eq?: 1 }
  | { img: string; w: number; h: number; /** a figura traz as alternativas */ alt?: 1 }

export type Kind = 'multipla' | 'vf' | 'soma' | 'aberta'

interface Base {
  /** número da questão dentro do assunto */
  n: number
  /** instituição que aplicou a questão */
  src: string
  /** página no PDF original, para conferência */
  p: number
  stem: Block[]
  /** texto de apoio compartilhado com outras questões */
  ctx?: Block[]
}

export interface ChoiceQuestion extends Base {
  kind: 'multipla'
  /** alternativas em texto; ausente quando elas estão numa figura */
  opts?: string[]
  /** quantidade de alternativas quando estão numa figura */
  nopts?: number
  ans: number
}

export interface TrueFalseQuestion extends Base {
  kind: 'vf'
  labels: 'VF' | 'CE'
  ans: Array<0 | 1>
  /** índices dos blocos do enunciado que são os itens a julgar */
  items?: number[]
}

export interface SumQuestion extends Base {
  kind: 'soma'
  ans: number
  /** valores dos itens (01, 02, 04…) quando identificados no texto */
  vals?: number[]
  items?: number[]
  parts?: number[]
}

export interface OpenQuestion extends Base {
  kind: 'aberta'
  ans: Block[]
}

export type BankQuestion = ChoiceQuestion | TrueFalseQuestion | SumQuestion | OpenQuestion

export interface Chapter {
  id: string
  title: string
  area: AreaId
  count: number
}

export type KindCode = 'm' | 'v' | 's' | 'a'

/** Linha do índice: o suficiente para filtrar sem carregar os enunciados. */
export interface IndexRow {
  id: string
  chapter: string
  n: number
  src: string
  kind: KindCode
  figure: boolean
}

export const KIND_LABEL: Record<KindCode, string> = {
  m: 'Múltipla escolha',
  v: 'Certo ou errado',
  s: 'Somatória',
  a: 'Discursiva',
}

export const KIND_CODE: Record<Kind, KindCode> = { multipla: 'm', vf: 'v', soma: 's', aberta: 'a' }

export const questionId = (chapter: string, n: number) => `${chapter}:${n}`
