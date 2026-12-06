import type { AreaId, Question, SimulationId, Topic } from './types'
import * as geral from './topics/geral'
import * as fisicoQuimica from './topics/fisico-quimica'
import * as organica from './topics/organica'
import * as laboratorio from './topics/laboratorio'

export * from './types'
export { AREAS, AREA_BY_ID } from './areas'

const modules = [geral, fisicoQuimica, organica, laboratorio]

export const TOPICS: Topic[] = modules.flatMap((m) => m.topics)
export const QUESTIONS: Question[] = modules.flatMap((m) => m.questions)

export const TOPIC_BY_ID: ReadonlyMap<string, Topic> = new Map(TOPICS.map((t) => [t.id, t]))
export const QUESTION_BY_ID: ReadonlyMap<string, Question> = new Map(QUESTIONS.map((q) => [q.id, q]))

export function topicsOf(area: AreaId): Topic[] {
  return TOPICS.filter((t) => t.area === area)
}

export function questionsOf(topicId: string): Question[] {
  return QUESTIONS.filter((q) => q.topic === topicId)
}

export interface SimulationInfo {
  id: SimulationId
  title: string
  description: string
  /** Fórmula ou símbolo que identifica a simulação no cartão */
  mark: string
}

export const SIMULATIONS: SimulationInfo[] = [
  {
    id: 'balanceamento',
    title: 'Balanceador de equações',
    description: 'Digite qualquer equação e veja os coeficientes e a contagem de átomos dos dois lados.',
    mark: 'aA + bB → cC',
  },
  {
    id: 'titulacao',
    title: 'Titulação ácido-base',
    description: 'Adicione NaOH ao HCl pela bureta, acompanhe o pH e a cor de três indicadores.',
    mark: 'pH 7,00',
  },
  {
    id: 'massa-molar',
    title: 'Calculadora de massa molar',
    description: 'Escreva uma fórmula e veja a massa de cada elemento, passo a passo.',
    mark: 'M = Σ n·A',
  },
  {
    id: 'tabela-periodica',
    title: 'Tabela periódica',
    description: 'Os 118 elementos, com filtro por família e destaque das propriedades periódicas.',
    mark: '118',
  },
]

export const SIMULATION_BY_ID = Object.fromEntries(SIMULATIONS.map((s) => [s.id, s])) as Record<
  SimulationId,
  SimulationInfo
>
