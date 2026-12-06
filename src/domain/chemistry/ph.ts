const KW = 1e-14

export interface TitrationInput {
  /** Ácido forte monoprótico (ex.: HCl), em mol/L */
  acidConcentration: number
  /** Volume do ácido no béquer, em mL */
  acidVolume: number
  /** Base forte monohidroxilada (ex.: NaOH), em mol/L */
  baseConcentration: number
  /** Volume de base adicionado pela bureta, em mL */
  baseVolume: number
}

/**
 * pH da mistura de ácido forte com base forte a 25 °C.
 * Usa [H⁺] = (d + √(d² + 4Kw)) / 2, com d = excesso de H⁺ em mol/L,
 * o que vale também perto do ponto de equivalência.
 */
export function strongAcidBasePH(input: TitrationInput): number {
  const totalL = (input.acidVolume + input.baseVolume) / 1000
  if (totalL <= 0) return 7
  const nH = (input.acidConcentration * input.acidVolume) / 1000
  const nOH = (input.baseConcentration * input.baseVolume) / 1000
  const d = (nH - nOH) / totalL
  const h = (d + Math.sqrt(d * d + 4 * KW)) / 2
  return -Math.log10(h)
}

/** Volume de base (mL) que neutraliza todo o ácido. */
export function equivalenceVolume(input: Omit<TitrationInput, 'baseVolume'>): number {
  return (input.acidConcentration * input.acidVolume) / input.baseConcentration
}

export interface Indicator {
  id: string
  name: string
  /** Descrição da viragem em linguagem de bancada */
  range: string
  color: (pH: number) => string
}

type Stop = [number, [number, number, number, number]] // pH, rgba

function ramp(stops: Stop[]) {
  return (pH: number) => {
    if (pH <= stops[0][0]) return rgba(stops[0][1])
    for (let i = 1; i < stops.length; i++) {
      const [p1, c1] = stops[i]
      const [p0, c0] = stops[i - 1]
      if (pH <= p1) {
        const t = (pH - p0) / (p1 - p0)
        return rgba(c0.map((v, k) => v + (c1[k] - v) * t) as Stop[1])
      }
    }
    return rgba(stops[stops.length - 1][1])
  }
}

function rgba([r, g, b, a]: Stop[1]) {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a.toFixed(2)})`
}

export const INDICATORS: Indicator[] = [
  {
    id: 'fenolftaleina',
    name: 'Fenolftaleína',
    range: 'incolor até pH 8,2 · rosa acima de 10',
    color: ramp([
      [8.2, [214, 226, 238, 0.7]],
      [10, [222, 49, 140, 0.85]],
    ]),
  },
  {
    id: 'bromotimol',
    name: 'Azul de bromotimol',
    range: 'amarelo até pH 6,0 · azul acima de 7,6',
    color: ramp([
      [6, [232, 196, 40, 0.85]],
      [6.8, [118, 170, 60, 0.85]],
      [7.6, [38, 92, 200, 0.85]],
    ]),
  },
  {
    id: 'universal',
    name: 'Indicador universal',
    range: 'vermelho (ácido) · verde (neutro) · violeta (básico)',
    color: ramp([
      [1, [214, 40, 40, 0.85]],
      [4, [240, 140, 30, 0.85]],
      [6, [236, 206, 40, 0.85]],
      [7, [60, 160, 70, 0.85]],
      [9, [30, 110, 190, 0.85]],
      [12, [110, 50, 160, 0.85]],
    ]),
  },
]
