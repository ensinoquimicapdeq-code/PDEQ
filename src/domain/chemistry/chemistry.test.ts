import { describe, expect, it } from 'vitest'
import { balanceEquation } from './balance'
import { ELEMENTS, positionOf } from './elements'
import { FormulaError, molarMass, parseFormula, prettyFormula } from './formula'
import { equivalenceVolume, strongAcidBasePH } from './ph'

const counts = (f: string) => Object.fromEntries(parseFormula(f))

describe('tabela periódica', () => {
  it('tem os 118 elementos em ordem', () => {
    expect(ELEMENTS).toHaveLength(118)
    expect(ELEMENTS[0].symbol).toBe('H')
    expect(ELEMENTS[117].symbol).toBe('Og')
    expect(new Set(ELEMENTS.map((e) => e.symbol)).size).toBe(118)
  })

  it('posiciona elementos em período e grupo', () => {
    expect(positionOf(1)).toEqual({ period: 1, group: 1 })
    expect(positionOf(2)).toEqual({ period: 1, group: 18 })
    expect(positionOf(5)).toEqual({ period: 2, group: 13 })
    expect(positionOf(17)).toEqual({ period: 3, group: 17 })
    expect(positionOf(26)).toEqual({ period: 4, group: 8 })
    expect(positionOf(56)).toEqual({ period: 6, group: 2 })
    expect(positionOf(60)).toEqual({ period: 6, group: null })
    expect(positionOf(72)).toEqual({ period: 6, group: 4 })
    expect(positionOf(86)).toEqual({ period: 6, group: 18 })
    expect(positionOf(118)).toEqual({ period: 7, group: 18 })
  })
})

describe('fórmulas', () => {
  it('conta átomos com parênteses, colchetes e hidratos', () => {
    expect(counts('H2O')).toEqual({ H: 2, O: 1 })
    expect(counts('Ca(OH)2')).toEqual({ Ca: 1, O: 2, H: 2 })
    expect(counts('Al2(SO4)3')).toEqual({ Al: 2, S: 3, O: 12 })
    expect(counts('K4[Fe(CN)6]')).toEqual({ K: 4, Fe: 1, C: 6, N: 6 })
    expect(counts('CuSO4·5H2O')).toEqual({ Cu: 1, S: 1, O: 9, H: 10 })
    expect(counts('C₆H₁₂O₆')).toEqual({ C: 6, H: 12, O: 6 })
  })

  it('diferencia CO de Co', () => {
    expect(counts('CO')).toEqual({ C: 1, O: 1 })
    expect(counts('CoCl2')).toEqual({ Co: 1, Cl: 2 })
  })

  it('recusa fórmulas inválidas com mensagem clara', () => {
    expect(() => parseFormula('Xy2')).toThrow(FormulaError)
    expect(() => parseFormula('Ca(OH2')).toThrow(/Falta fechar/)
    expect(() => parseFormula('h2o')).toThrow(/maiúscula/)
    expect(() => parseFormula('')).toThrow(FormulaError)
  })

  it('calcula massa molar', () => {
    expect(molarMass('H2O').total).toBeCloseTo(18.015, 2)
    expect(molarMass('NaCl').total).toBeCloseTo(58.44, 2)
    expect(molarMass('C6H12O6').total).toBeCloseTo(180.156, 2)
  })

  it('escreve índices subscritos', () => {
    expect(prettyFormula('H2SO4')).toBe('H₂SO₄')
    expect(prettyFormula('CuSO4.5H2O')).toBe('CuSO₄·5H₂O')
    expect(prettyFormula('Ca(OH)2')).toBe('Ca(OH)₂')
  })
})

describe('balanceamento', () => {
  const coef = (eq: string) => balanceEquation(eq).coefficients

  it('balanceia reações comuns', () => {
    expect(coef('H2 + O2 -> H2O')).toEqual([2, 1, 2])
    expect(coef('CH4 + O2 -> CO2 + H2O')).toEqual([1, 2, 1, 2])
    expect(coef('Fe + O2 = Fe2O3')).toEqual([4, 3, 2])
    expect(coef('C3H8 + O2 → CO2 + H2O')).toEqual([1, 5, 3, 4])
    expect(coef('Al + HCl -> AlCl3 + H2')).toEqual([2, 6, 2, 3])
    expect(coef('KMnO4 + HCl -> KCl + MnCl2 + Cl2 + H2O')).toEqual([2, 16, 2, 2, 5, 8])
  })

  it('ignora coeficientes já escritos', () => {
    expect(coef('2H2 + O2 -> 2H2O')).toEqual([2, 1, 2])
  })

  it('avisa quando um elemento aparece só de um lado', () => {
    expect(() => balanceEquation('H2 + O2 -> NaCl')).toThrow(/só de um lado/)
  })

  it('exige uma seta', () => {
    expect(() => balanceEquation('H2 + O2')).toThrow(/seta/)
  })
})

describe('pH de ácido forte com base forte', () => {
  const base = { acidConcentration: 0.1, acidVolume: 25, baseConcentration: 0.1 }

  it('começa no pH do ácido', () => {
    expect(strongAcidBasePH({ ...base, baseVolume: 0 })).toBeCloseTo(1, 5)
  })

  it('é 7 na equivalência', () => {
    expect(equivalenceVolume(base)).toBeCloseTo(25)
    expect(strongAcidBasePH({ ...base, baseVolume: 25 })).toBeCloseTo(7, 5)
  })

  it('fica básico com excesso de base', () => {
    // 5 mL de excesso de NaOH 0,1 mol/L em 55 mL: [OH⁻] = 0,0005/0,055
    const expected = 14 + Math.log10(0.0005 / 0.055)
    expect(strongAcidBasePH({ ...base, baseVolume: 30 })).toBeCloseTo(expected, 4)
  })
})
