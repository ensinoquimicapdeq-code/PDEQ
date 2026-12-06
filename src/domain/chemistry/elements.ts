export type ElementCategory =
  | 'metal-alcalino'
  | 'metal-alcalino-terroso'
  | 'metal-de-transicao'
  | 'outro-metal'
  | 'semimetal'
  | 'nao-metal'
  | 'halogenio'
  | 'gas-nobre'
  | 'lantanideo'
  | 'actinideo'

export interface ChemicalElement {
  number: number
  symbol: string
  name: string
  /** Massa atômica em u. Para elementos sem isótopo estável, o número de massa do isótopo mais estável. */
  mass: number
  /** true quando `mass` é o número de massa do isótopo mais estável (exibido entre colchetes). */
  massIsApprox: boolean
  category: ElementCategory
  period: number
  /** Grupo de 1 a 18. Lantanídeos e actinídeos ficam sem grupo (null). */
  group: number | null
}

export const CATEGORY_LABEL: Record<ElementCategory, string> = {
  'metal-alcalino': 'Metal alcalino',
  'metal-alcalino-terroso': 'Metal alcalinoterroso',
  'metal-de-transicao': 'Metal de transição',
  'outro-metal': 'Outros metais',
  semimetal: 'Semimetal',
  'nao-metal': 'Não metal',
  halogenio: 'Halogênio',
  'gas-nobre': 'Gás nobre',
  lantanideo: 'Lantanídeo',
  actinideo: 'Actinídeo',
}

// símbolo, nome, massa. Massa entre colchetes no texto original = isótopo mais estável (negativa aqui).
const RAW: Array<[string, string, number]> = [
  ['H', 'Hidrogênio', 1.008], ['He', 'Hélio', 4.0026], ['Li', 'Lítio', 6.94], ['Be', 'Berílio', 9.0122],
  ['B', 'Boro', 10.81], ['C', 'Carbono', 12.011], ['N', 'Nitrogênio', 14.007], ['O', 'Oxigênio', 15.999],
  ['F', 'Flúor', 18.998], ['Ne', 'Neônio', 20.18], ['Na', 'Sódio', 22.99], ['Mg', 'Magnésio', 24.305],
  ['Al', 'Alumínio', 26.982], ['Si', 'Silício', 28.085], ['P', 'Fósforo', 30.974], ['S', 'Enxofre', 32.06],
  ['Cl', 'Cloro', 35.45], ['Ar', 'Argônio', 39.948], ['K', 'Potássio', 39.098], ['Ca', 'Cálcio', 40.078],
  ['Sc', 'Escândio', 44.956], ['Ti', 'Titânio', 47.867], ['V', 'Vanádio', 50.942], ['Cr', 'Cromo', 51.996],
  ['Mn', 'Manganês', 54.938], ['Fe', 'Ferro', 55.845], ['Co', 'Cobalto', 58.933], ['Ni', 'Níquel', 58.693],
  ['Cu', 'Cobre', 63.546], ['Zn', 'Zinco', 65.38], ['Ga', 'Gálio', 69.723], ['Ge', 'Germânio', 72.63],
  ['As', 'Arsênio', 74.922], ['Se', 'Selênio', 78.971], ['Br', 'Bromo', 79.904], ['Kr', 'Criptônio', 83.798],
  ['Rb', 'Rubídio', 85.468], ['Sr', 'Estrôncio', 87.62], ['Y', 'Ítrio', 88.906], ['Zr', 'Zircônio', 91.224],
  ['Nb', 'Nióbio', 92.906], ['Mo', 'Molibdênio', 95.95], ['Tc', 'Tecnécio', -98], ['Ru', 'Rutênio', 101.07],
  ['Rh', 'Ródio', 102.91], ['Pd', 'Paládio', 106.42], ['Ag', 'Prata', 107.87], ['Cd', 'Cádmio', 112.41],
  ['In', 'Índio', 114.82], ['Sn', 'Estanho', 118.71], ['Sb', 'Antimônio', 121.76], ['Te', 'Telúrio', 127.6],
  ['I', 'Iodo', 126.9], ['Xe', 'Xenônio', 131.29], ['Cs', 'Césio', 132.91], ['Ba', 'Bário', 137.33],
  ['La', 'Lantânio', 138.91], ['Ce', 'Cério', 140.12], ['Pr', 'Praseodímio', 140.91], ['Nd', 'Neodímio', 144.24],
  ['Pm', 'Promécio', -145], ['Sm', 'Samário', 150.36], ['Eu', 'Európio', 151.96], ['Gd', 'Gadolínio', 157.25],
  ['Tb', 'Térbio', 158.93], ['Dy', 'Disprósio', 162.5], ['Ho', 'Hólmio', 164.93], ['Er', 'Érbio', 167.26],
  ['Tm', 'Túlio', 168.93], ['Yb', 'Itérbio', 173.05], ['Lu', 'Lutécio', 174.97], ['Hf', 'Háfnio', 178.49],
  ['Ta', 'Tântalo', 180.95], ['W', 'Tungstênio', 183.84], ['Re', 'Rênio', 186.21], ['Os', 'Ósmio', 190.23],
  ['Ir', 'Irídio', 192.22], ['Pt', 'Platina', 195.08], ['Au', 'Ouro', 196.97], ['Hg', 'Mercúrio', 200.59],
  ['Tl', 'Tálio', 204.38], ['Pb', 'Chumbo', 207.2], ['Bi', 'Bismuto', 208.98], ['Po', 'Polônio', -209],
  ['At', 'Astato', -210], ['Rn', 'Radônio', -222], ['Fr', 'Frâncio', -223], ['Ra', 'Rádio', -226],
  ['Ac', 'Actínio', -227], ['Th', 'Tório', 232.04], ['Pa', 'Protactínio', 231.04], ['U', 'Urânio', 238.03],
  ['Np', 'Netúnio', -237], ['Pu', 'Plutônio', -244], ['Am', 'Amerício', -243], ['Cm', 'Cúrio', -247],
  ['Bk', 'Berquélio', -247], ['Cf', 'Califórnio', -251], ['Es', 'Einstênio', -252], ['Fm', 'Férmio', -257],
  ['Md', 'Mendelévio', -258], ['No', 'Nobélio', -259], ['Lr', 'Laurêncio', -266], ['Rf', 'Rutherfórdio', -267],
  ['Db', 'Dúbnio', -268], ['Sg', 'Seabórgio', -269], ['Bh', 'Bóhrio', -270], ['Hs', 'Hássio', -269],
  ['Mt', 'Meitnério', -278], ['Ds', 'Darmstádtio', -281], ['Rg', 'Roentgênio', -282], ['Cn', 'Copernício', -285],
  ['Nh', 'Nihônio', -286], ['Fl', 'Fleróvio', -289], ['Mc', 'Moscóvio', -290], ['Lv', 'Livermório', -293],
  ['Ts', 'Tenesso', -294], ['Og', 'Oganessônio', -294],
]

const ALKALI = new Set([3, 11, 19, 37, 55, 87])
const ALKALINE_EARTH = new Set([4, 12, 20, 38, 56, 88])
const NONMETAL = new Set([1, 6, 7, 8, 15, 16, 34])
const HALOGEN = new Set([9, 17, 35, 53, 85, 117])
const NOBLE = new Set([2, 10, 18, 36, 54, 86, 118])
const METALLOID = new Set([5, 14, 32, 33, 51, 52])

function categoryOf(z: number): ElementCategory {
  if (ALKALI.has(z)) return 'metal-alcalino'
  if (ALKALINE_EARTH.has(z)) return 'metal-alcalino-terroso'
  if (NONMETAL.has(z)) return 'nao-metal'
  if (HALOGEN.has(z)) return 'halogenio'
  if (NOBLE.has(z)) return 'gas-nobre'
  if (METALLOID.has(z)) return 'semimetal'
  if (z >= 57 && z <= 71) return 'lantanideo'
  if (z >= 89 && z <= 103) return 'actinideo'
  if ((z >= 21 && z <= 30) || (z >= 39 && z <= 48) || (z >= 72 && z <= 80) || (z >= 104 && z <= 112)) {
    return 'metal-de-transicao'
  }
  return 'outro-metal'
}

/** Período e grupo a partir do número atômico, seguindo a tabela de 18 colunas. */
export function positionOf(z: number): { period: number; group: number | null } {
  if (z <= 2) return { period: 1, group: z === 1 ? 1 : 18 }
  const shortPeriods: Array<[number, number]> = [[3, 2], [11, 3]]
  for (const [start, period] of shortPeriods) {
    if (z >= start && z < start + 8) {
      const i = z - start
      return { period, group: i < 2 ? i + 1 : i + 11 }
    }
  }
  if (z >= 19 && z <= 36) return { period: 4, group: z - 18 }
  if (z >= 37 && z <= 54) return { period: 5, group: z - 36 }
  const longPeriods: Array<[number, number]> = [[55, 6], [87, 7]]
  for (const [start, period] of longPeriods) {
    const i = z - start
    if (i < 0 || i >= 32) continue
    if (i < 2) return { period, group: i + 1 }
    if (i < 17) return { period, group: null } // lantanídeos (57–71) ou actinídeos (89–103)
    return { period, group: i - 13 }
  }
  throw new Error(`Número atômico fora da tabela: ${z}`)
}

export const ELEMENTS: ChemicalElement[] = RAW.map(([symbol, name, m], i) => {
  const number = i + 1
  return {
    number,
    symbol,
    name,
    mass: Math.abs(m),
    massIsApprox: m < 0,
    category: categoryOf(number),
    ...positionOf(number),
  }
})

export const ELEMENTS_BY_SYMBOL: ReadonlyMap<string, ChemicalElement> = new Map(
  ELEMENTS.map((e) => [e.symbol, e]),
)

export function formatMass(e: ChemicalElement): string {
  const value = e.mass.toLocaleString('pt-BR', { maximumFractionDigits: 3 })
  return e.massIsApprox ? `[${value}]` : value
}
