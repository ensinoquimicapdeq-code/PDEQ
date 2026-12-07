import { describe, expect, it } from 'vitest'
import { safeReturn, signInPath } from './return-path'

describe('volta depois do login', () => {
  it('guarda a página pedida, com filtros', () => {
    expect(signInPath('/simulado')).toBe('/entrar?volta=%2Fsimulado')
    expect(signInPath('/')).toBe('/entrar')
    const volta = new URLSearchParams(signInPath('/questoes?assunto=termoquimica').split('?')[1]).get('volta')
    expect(safeReturn(volta)).toBe('/questoes?assunto=termoquimica')
  })

  it('nunca manda para outro site nem de volta ao login', () => {
    expect(safeReturn(null)).toBe('/turmas')
    expect(safeReturn('https://exemplo.com')).toBe('/turmas')
    expect(safeReturn('//exemplo.com')).toBe('/turmas')
    expect(safeReturn('/\\exemplo.com')).toBe('/turmas')
    expect(safeReturn('/entrar?volta=/x')).toBe('/turmas')
  })
})
