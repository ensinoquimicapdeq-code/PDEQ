/**
 * Modelo dos conteúdos da plataforma. Para incluir um tema ou questão,
 * veja CONTRIBUINDO.md na raiz do repositório.
 *
 * Nos textos, **palavra** vira negrito. Escreva fórmulas com índices
 * subscritos (H₂O) ou com números (H2O) dentro de blocos `formula`.
 */

export type AreaId = 'geral' | 'fisico-quimica' | 'organica' | 'laboratorio'

export interface Area {
  id: AreaId
  name: string
  /** Rótulo curto para etiquetas e filtros */
  short: string
  description: string
}

export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'list'; items: string[]; ordered?: boolean }
  | { kind: 'key'; text: string }
  | { kind: 'formula'; text: string; caption?: string }
  | { kind: 'example'; title: string; steps: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] }

export interface Section {
  title: string
  blocks: Block[]
}

export interface Topic {
  id: string
  area: AreaId
  title: string
  /** Uma frase sobre o que o estudante vai saber fazer */
  summary: string
  /** Onde esse conteúdo aparece no curso técnico ou no trabalho */
  inPractice: string
  /** ID de vídeo do YouTube (opcional). Quando presente, a videoaula aparece no tema. */
  youtubeId?: string
  /** Simulação relacionada, se houver */
  simulation?: SimulationId
  sections: Section[]
}

export type Difficulty = 1 | 2 | 3

export interface Question {
  id: string
  topic: string
  difficulty: Difficulty
  prompt: string
  options: string[]
  /** Índice da alternativa correta em `options` */
  answer: number
  explanation: string
}

export type SimulationId = 'tabela-periodica' | 'massa-molar' | 'balanceamento' | 'titulacao'
