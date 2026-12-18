/**
 * Flashcards visuais de Química Orgânica: só o essencial, com a estrutura desenhada.
 * Coordenadas em comprimentos de ligação (ver components/Molecule.tsx).
 */
import type { Atom, Bond, MoleculeData } from '../components/Molecule'

export interface Flashcard {
  id: string
  /** Pergunta da frente */
  prompt: string
  /** Estruturas da frente (duas lado a lado nas comparações) */
  molecules?: MoleculeData[]
  /** Frente só com texto (sem estrutura) */
  text?: string
  answer: string
  detail: string
  example?: string
}

export interface Deck {
  id: string
  title: string
  blurb: string
  /** Tema da plataforma ligado ao baralho */
  topic: string
  /** Cartão cuja estrutura ilustra a capa do baralho */
  cover?: string
  cards: Flashcard[]
}

/* ------------------------------------------------------------------ */
/* Ajudantes de desenho                                                */
/* ------------------------------------------------------------------ */

const H = Math.sqrt(3) / 2 // 0,866

/** Cadeia em zigue-zague com n átomos. */
function chain(
  n: number,
  name: string,
  o: { labels?: Record<number, string>; orders?: Record<number, 1 | 2 | 3>; marks?: number[]; up?: boolean } = {},
): MoleculeData {
  const atoms: Atom[] = Array.from({ length: n }, (_, i) => ({
    x: i * H,
    y: (i % 2 === 1) === !o.up ? 0.5 : 0,
    label: o.labels?.[i],
    mark: o.marks?.includes(i),
  }))
  const bonds: Bond[] = Array.from({ length: n - 1 }, (_, i) => [i, i + 1, o.orders?.[i] ?? 1])
  return { atoms, bonds, name }
}

/** Anel de seis com o vértice 0 em cima. aromatic: duplas alternadas. */
function hexagon(name: string, aromatic: boolean, extra: { atoms?: Atom[]; bonds?: Bond[]; marks?: number[] } = {}): MoleculeData {
  const atoms: Atom[] = [90, 30, -30, -90, -150, 150].map((deg, i) => ({
    x: Math.cos((deg * Math.PI) / 180),
    y: Math.sin((deg * Math.PI) / 180),
    mark: extra.marks?.includes(i),
  }))
  const bonds: Bond[] = atoms.map((_, i) => [i, (i + 1) % 6, aromatic && i % 2 === 0 ? 2 : 1, 'in'] as Bond)
  return { atoms: [...atoms, ...(extra.atoms ?? [])], bonds: [...bonds, ...(extra.bonds ?? [])], ring: [0, 0], name }
}

function mol(name: string, atoms: Array<[number, number, string?, boolean?]>, bonds: Bond[]): MoleculeData {
  return { name, atoms: atoms.map(([x, y, label, mark]) => ({ x, y, label, mark })), bonds }
}

/* ------------------------------------------------------------------ */
/* Moléculas usadas em mais de um cartão                               */
/* ------------------------------------------------------------------ */

const butano = chain(4, 'butano')
const metilpropano = mol('metilpropano', [[0, 0], [-H, -0.5], [H, -0.5], [0, 1]], [[0, 1], [0, 2], [0, 3]])
const etanol = chain(3, 'etanol', { labels: { 2: 'OH' } })
const etoxietano = chain(5, 'etoxietano', { labels: { 2: 'O' } })
const benzeno = hexagon('benzeno', true)
const cicloexano = hexagon('cicloexano', false)
const propanona = (mark = false) =>
  mol('propanona', [[0, 0], [H, 0.5, undefined, mark], [2 * H, 0], [H, 1.5, 'O']], [[0, 1], [1, 2], [1, 3, 2]])
/** 2-metilbutano: 0 e 3 e 4 primários, 2 secundário, 1 terciário */
const metilbutano = (mark: number) =>
  mol(
    '2-metilbutano',
    [[0, 0], [H, 0.5], [2 * H, 0], [3 * H, 0.5], [H, 1.5]].map(([x, y], i) => [x, y, undefined, i === mark] as [number, number, string?, boolean?]),
    [[0, 1], [1, 2], [2, 3], [1, 4]],
  )

/* ------------------------------------------------------------------ */
/* Baralhos                                                            */
/* ------------------------------------------------------------------ */

const funcoes: Deck = {
  id: 'funcoes',
  cover: 'fo-ester',
  title: 'Funções orgânicas',
  blurb: 'Reconheça o grupo funcional pela estrutura.',
  topic: 'funcoes-organicas',
  cards: [
    {
      id: 'fo-alcano', prompt: 'Que função é esta?', molecules: [butano],
      answer: 'Alcano', detail: 'Só ligações simples entre carbonos. Fórmula geral CₙH₂ₙ₊₂. Sufixo -ano.', example: 'Butano, o gás de isqueiro.',
    },
    {
      id: 'fo-alceno', prompt: 'Que função é esta?', molecules: [chain(4, 'but-1-eno', { orders: { 0: 2 } })],
      answer: 'Alceno', detail: 'Uma ligação dupla C=C. Fórmula geral CₙH₂ₙ. Sufixo -eno.', example: 'Eteno: o gás que amadurece frutas.',
    },
    {
      id: 'fo-alcino', prompt: 'Que função é esta?', molecules: [mol('but-2-ino', [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 1], [1, 2, 3], [2, 3]])],
      answer: 'Alcino', detail: 'Uma ligação tripla C≡C (os quatro átomos ficam em linha). Fórmula geral CₙH₂ₙ₋₂. Sufixo -ino.', example: 'Etino (acetileno), do maçarico.',
    },
    {
      id: 'fo-ciclo', prompt: 'Que tipo de hidrocarboneto é este?', molecules: [cicloexano],
      answer: 'Cicloalcano', detail: 'Cadeia fechada só com ligações simples. Prefixo ciclo-.', example: 'Cicloexano, solvente industrial.',
    },
    {
      id: 'fo-aromatico', prompt: 'Que tipo de hidrocarboneto é este?', molecules: [benzeno],
      answer: 'Aromático', detail: 'Anel benzênico: seis carbonos com duplas alternadas (ressonância).', example: 'Benzeno; tolueno, do thinner.',
    },
    {
      id: 'fo-alcool', prompt: 'Que função é esta?', molecules: [etanol],
      answer: 'Álcool', detail: 'Hidroxila (–OH) ligada a carbono saturado. Sufixo -ol.', example: 'Etanol, do combustível e do álcool 70%.',
    },
    {
      id: 'fo-fenol', prompt: 'Que função é esta?', molecules: [hexagon('fenol', true, { atoms: [{ x: 0, y: 2.1, label: 'OH' }], bonds: [[0, 6]] })],
      answer: 'Fenol', detail: 'Hidroxila (–OH) ligada direto ao anel aromático. Caráter ácido fraco.', example: 'Fenol comum, antisséptico.',
    },
    {
      id: 'fo-eter', prompt: 'Que função é esta?', molecules: [etoxietano],
      answer: 'Éter', detail: 'Oxigênio entre dois carbonos: R–O–R′. Nome: prefixo + oxi + hidrocarboneto.', example: 'Etoxietano (éter comum), já usado como anestésico.',
    },
    {
      id: 'fo-aldeido', prompt: 'Que função é esta?',
      molecules: [mol('propanal', [[0, 0], [H, 0.5], [2 * H, 0], [3 * H, 0.5, 'O'], [2 * H, -1, 'H']], [[0, 1], [1, 2], [2, 3, 2], [2, 4]])],
      answer: 'Aldeído', detail: 'Carbonila (C=O) na ponta da cadeia, com um H no carbono: –CHO. Sufixo -al.', example: 'Metanal (formol).',
    },
    {
      id: 'fo-cetona', prompt: 'Que função é esta?', molecules: [propanona()],
      answer: 'Cetona', detail: 'Carbonila (C=O) entre dois carbonos. Sufixo -ona.', example: 'Propanona (acetona), do removedor de esmalte.',
    },
    {
      id: 'fo-acido', prompt: 'Que função é esta?',
      molecules: [mol('ácido etanoico', [[0, 0], [H, 0.5], [H, 1.5, 'O'], [2 * H, 0, 'OH']], [[0, 1], [1, 2, 2], [1, 3]])],
      answer: 'Ácido carboxílico', detail: 'Carboxila: –COOH (C=O e –OH no mesmo carbono). Nome: ácido + … + oico.', example: 'Ácido etanoico (acético), do vinagre.',
    },
    {
      id: 'fo-ester', prompt: 'Que função é esta?',
      molecules: [mol('etanoato de etila', [[0, 0], [H, 0.5], [H, 1.5, 'O'], [2 * H, 0, 'O'], [3 * H, 0.5], [4 * H, 0]], [[0, 1], [1, 2, 2], [1, 3], [3, 4], [4, 5]])],
      answer: 'Éster', detail: 'R–COO–R′: o H da carboxila trocado por um carbono. Nome: …ato de …ila.', example: 'Etanoato de etila; ésteres dão aroma às frutas.',
    },
    {
      id: 'fo-amina', prompt: 'Que função é esta?', molecules: [chain(3, 'etanamina', { labels: { 2: 'NH2' } })],
      answer: 'Amina', detail: 'Derivada da amônia (NH₃): nitrogênio ligado a carbono. Caráter básico. Sufixo -amina.', example: 'Metilamina: cheiro de peixe.',
    },
    {
      id: 'fo-amida', prompt: 'Que função é esta?',
      molecules: [mol('etanamida', [[0, 0], [H, 0.5], [H, 1.5, 'O'], [2 * H, 0, 'NH2']], [[0, 1], [1, 2, 2], [1, 3]])],
      answer: 'Amida', detail: 'Carbonila (C=O) ligada a nitrogênio. Sufixo -amida.', example: 'Ureia, do adubo e da urina.',
    },
    {
      id: 'fo-haleto', prompt: 'Que função é esta?', molecules: [chain(3, 'cloroetano', { labels: { 2: 'Cl' } })],
      answer: 'Haleto orgânico', detail: 'Halogênio (F, Cl, Br, I) no lugar de um hidrogênio.', example: 'Cloroetano, anestésico em spray.',
    },
  ],
}

const cadeias: Deck = {
  id: 'cadeias',
  title: 'Cadeias carbônicas',
  blurb: 'Classifique a cadeia e os carbonos.',
  topic: 'cadeias-carbonicas',
  cards: [
    {
      id: 'cc-primario', prompt: 'Como se classifica o carbono destacado?', molecules: [metilbutano(3)],
      answer: 'Primário', detail: 'Ligado a apenas 1 outro carbono.',
    },
    {
      id: 'cc-secundario', prompt: 'Como se classifica o carbono destacado?', molecules: [metilbutano(2)],
      answer: 'Secundário', detail: 'Ligado a 2 outros carbonos.',
    },
    {
      id: 'cc-terciario', prompt: 'Como se classifica o carbono destacado?', molecules: [metilbutano(1)],
      answer: 'Terciário', detail: 'Ligado a 3 outros carbonos. É onde a cadeia ramifica.',
    },
    {
      id: 'cc-quaternario', prompt: 'Como se classifica o carbono destacado?',
      molecules: [mol('dimetilpropano', [[0, 0, undefined, true], [1, 0], [-1, 0], [0, 1], [0, -1]], [[0, 1], [0, 2], [0, 3], [0, 4]])],
      answer: 'Quaternário', detail: 'Ligado a 4 outros carbonos.',
    },
    {
      id: 'cc-ramificada', prompt: 'Normal ou ramificada?', molecules: [metilpropano],
      answer: 'Ramificada', detail: 'Tem mais de duas pontas: existe carbono terciário ou quaternário.', example: 'Metilpropano (isobutano).',
    },
    {
      id: 'cc-hetero', prompt: 'Homogênea ou heterogênea?', molecules: [etoxietano],
      answer: 'Heterogênea', detail: 'Tem um heteroátomo (O, N, S…) ENTRE dois carbonos.',
    },
    {
      id: 'cc-homo-oh', prompt: 'Homogênea ou heterogênea?', molecules: [etanol],
      answer: 'Homogênea', detail: 'O oxigênio está na ponta, não entre carbonos. Só conta como heteroátomo da cadeia se estiver entre dois C.',
    },
    {
      id: 'cc-insaturada', prompt: 'Saturada ou insaturada?', molecules: [chain(5, 'pent-2-eno', { orders: { 1: 2 } })],
      answer: 'Insaturada', detail: 'Tem ligação dupla ou tripla entre carbonos. Saturada: só simples.',
    },
    {
      id: 'cc-aromatica', prompt: 'Como se classifica esta cadeia?',
      molecules: [hexagon('metilbenzeno', true, { atoms: [{ x: 0, y: 2 }], bonds: [[0, 6]] })],
      answer: 'Mista e aromática', detail: 'Tem anel benzênico (aromática) e um grupo metil fora do anel: parte fechada + parte aberta = cadeia mista.', example: 'Metilbenzeno (tolueno).',
    },
  ],
}

const hibridizacao: Deck = {
  id: 'hibridizacao',
  title: 'Hibridização do carbono',
  blurb: 'sp³, sp² ou sp? Olhe as ligações do carbono destacado.',
  topic: 'cadeias-carbonicas',
  cards: [
    {
      id: 'hi-sp3', prompt: 'Qual a hibridização do carbono destacado?', molecules: [chain(3, 'propano', { marks: [1] })],
      answer: 'sp³', detail: '4 ligações simples (4 σ). Geometria tetraédrica, ângulo de 109,5°.',
    },
    {
      id: 'hi-sp2', prompt: 'Qual a hibridização do carbono destacado?', molecules: [chain(3, 'propeno', { orders: { 0: 2 }, marks: [1] })],
      answer: 'sp²', detail: 'Uma dupla e duas simples (3 σ e 1 π). Geometria trigonal plana, 120°.',
    },
    {
      id: 'hi-sp', prompt: 'Qual a hibridização do carbono destacado?', molecules: [mol('propino', [[0, 0], [1, 0, undefined, true], [2, 0]], [[0, 1, 3], [1, 2]])],
      answer: 'sp', detail: 'Uma tripla (ou duas duplas) e uma simples: 2 σ e 2 π. Geometria linear, 180°.',
    },
    {
      id: 'hi-carbonila', prompt: 'Qual a hibridização do carbono destacado?', molecules: [propanona(true)],
      answer: 'sp²', detail: 'O carbono da carbonila (C=O) faz uma dupla: trigonal plana, 120°.',
    },
    {
      id: 'hi-benzeno', prompt: 'Qual a hibridização dos carbonos do anel?', molecules: [hexagon('benzeno', true, { marks: [0] })],
      answer: 'sp²', detail: 'Todos os carbonos do benzeno são sp²: o anel é plano, com ângulos de 120°.',
    },
  ],
}

const isomeria: Deck = {
  id: 'isomeria',
  cover: 'is-optica',
  title: 'Isomeria',
  blurb: 'Mesma fórmula molecular, estruturas diferentes. Que tipo?',
  topic: 'isomeria',
  cards: [
    {
      id: 'is-cadeia', prompt: 'Que tipo de isomeria há entre estes dois?', molecules: [butano, metilpropano],
      answer: 'Plana de cadeia', detail: 'Mesma função, cadeias diferentes (normal × ramificada). Os dois são C₄H₁₀.',
    },
    {
      id: 'is-posicao', prompt: 'Que tipo de isomeria há entre estes dois?',
      molecules: [chain(4, 'propan-1-ol', { labels: { 3: 'OH' } }), mol('propan-2-ol', [[0, 0], [H, 0.5], [2 * H, 0], [H, 1.5, 'OH']], [[0, 1], [1, 2], [1, 3]])],
      answer: 'Plana de posição', detail: 'Mesma cadeia e mesma função; muda a posição do grupo (OH no C1 × no C2).',
    },
    {
      id: 'is-funcao', prompt: 'Que tipo de isomeria há entre estes dois?', molecules: [etanol, chain(3, 'metoximetano', { labels: { 1: 'O' } })],
      answer: 'Plana de função', detail: 'Funções diferentes com a mesma fórmula: álcool × éter (C₂H₆O).',
    },
    {
      id: 'is-metameria', prompt: 'Que tipo de isomeria há entre estes dois?', molecules: [chain(5, 'metoxipropano', { labels: { 1: 'O' } }), etoxietano],
      answer: 'Plana de compensação (metameria)', detail: 'Muda a posição do heteroátomo na cadeia (O depois do C1 × depois do C2).',
    },
    {
      id: 'is-geometrica', prompt: 'Que tipo de isomeria há entre estes dois?',
      molecules: [
        mol('cis-but-2-eno', [[-0.5, H], [0, 0], [1, 0], [1.5, H]], [[0, 1], [1, 2, 2], [2, 3]]),
        chain(4, 'trans-but-2-eno', { orders: { 1: 2 } }),
      ],
      answer: 'Geométrica (cis-trans)', detail: 'Dupla C=C com ligantes diferentes em cada carbono. Cis: mesmo lado; trans: lados opostos.',
    },
    {
      id: 'is-optica', prompt: 'Por que o carbono destacado é especial?',
      molecules: [mol('butan-2-ol', [[0, 0], [H, 0.5, undefined, true], [2 * H, 0], [3 * H, 0.5], [H, 1.5, 'OH']], [[0, 1], [1, 2], [2, 3], [1, 4]])],
      answer: 'Carbono quiral', detail: 'Tem 4 ligantes diferentes (H, OH, CH₃ e C₂H₅). Gera isomeria óptica: dois isômeros que desviam a luz polarizada para lados opostos.',
    },
  ],
}

const nomenclatura: Deck = {
  id: 'nomenclatura',
  cover: 'no-butanona',
  title: 'Nomenclatura',
  blurb: 'Prefixo + infixo + sufixo. Dê o nome.',
  topic: 'funcoes-organicas',
  cards: [
    {
      id: 'no-prefixos', prompt: 'Quantos carbonos indica cada prefixo?', text: 'met · et · prop · but · pent · hex',
      answer: '1 · 2 · 3 · 4 · 5 · 6', detail: 'Depois: hept (7), oct (8), non (9), dec (10).',
    },
    {
      id: 'no-infixos', prompt: 'O que indica cada infixo?', text: 'an · en · in',
      answer: 'Simples · dupla · tripla', detail: 'O infixo diz o tipo de ligação entre carbonos: but-an-o, but-en-o, but-in-o.',
    },
    { id: 'no-pentano', prompt: 'Qual é o nome?', molecules: [chain(5, 'pentano')], answer: 'Pentano', detail: 'pent (5 C) + an (simples) + o (hidrocarboneto).' },
    {
      id: 'no-buteno', prompt: 'Qual é o nome?', molecules: [chain(4, 'but-2-eno', { orders: { 1: 2 } })],
      answer: 'But-2-eno', detail: '4 C, dupla começando no carbono 2. Numere pela ponta mais perto da dupla.',
    },
    {
      id: 'no-propanol', prompt: 'Qual é o nome?', molecules: [chain(4, 'propan-1-ol', { labels: { 3: 'OH' } })],
      answer: 'Propan-1-ol', detail: '3 C + OH no carbono 1. O carbono do OH recebe o menor número.',
    },
    {
      id: 'no-butanona', prompt: 'Qual é o nome?',
      molecules: [mol('butanona', [[0, 0], [H, 0.5], [2 * H, 0], [3 * H, 0.5], [H, 1.5, 'O']], [[0, 1], [1, 2], [2, 3], [1, 4, 2]])],
      answer: 'Butanona', detail: 'but (4 C) + an + ona (cetona). Não precisa do número: só existe uma butanona.',
    },
    {
      id: 'no-propanoico', prompt: 'Qual é o nome?',
      molecules: [mol('ácido propanoico', [[0, 0], [H, 0.5], [2 * H, 0], [2 * H, -1, 'O'], [3 * H, 0.5, 'OH']], [[0, 1], [1, 2], [2, 3, 2], [2, 4]])],
      answer: 'Ácido propanoico', detail: 'ácido + prop (3 C, contando o da carboxila) + an + oico.',
    },
  ],
}

export const DECKS: Deck[] = [funcoes, cadeias, hibridizacao, isomeria, nomenclatura]
export const DECK_BY_ID = new Map(DECKS.map((d) => [d.id, d]))
export const decksOfTopic = (topicId: string) => DECKS.filter((d) => d.topic === topicId)
