import { describe, expect, it } from 'vitest'
import { compact, csvTemplate, decodeCsv, fromBank, parseQuizCsv, pointsFor, questionProblems, shortName, splitCsv } from './quiz'

describe('pontos', () => {
  it('acerto vale de 500 a 1000 pela rapidez', () => {
    expect(pointsFor(true, 0, 20_000, 0)).toBe(1000)
    expect(pointsFor(true, 10_000, 20_000, 0)).toBe(750)
    expect(pointsFor(true, 99_000, 20_000, 0)).toBe(500)
  })
  it('erro vale zero e sequência dá até +500', () => {
    expect(pointsFor(false, 0, 20_000, 3)).toBe(0)
    expect(pointsFor(true, 0, 20_000, 2)).toBe(1200)
    expect(pointsFor(true, 0, 20_000, 9)).toBe(1500)
  })
})

describe('nome curto', () => {
  it('primeiro nome e inicial do último', () => {
    expect(shortName('  Ana Beatriz  Lima ')).toBe('Ana L.')
    expect(shortName('Davi')).toBe('Davi')
    expect(shortName('')).toBe('Estudante')
  })
})

describe('.csv', () => {
  it('lê o modelo que o site oferece', () => {
    const { questions, errors } = parseQuizCsv(csvTemplate())
    expect(errors).toEqual([])
    expect(questions).toHaveLength(3)
    expect(questions[1]).toEqual({ prompt: 'Quantos carbonos indica o prefixo "but"?', options: ['2', '3', '4', '5'], answer: 2, seconds: 15 })
    expect(questions[2].options).toEqual(['Verdadeiro', 'Falso'])
  })
  it('aceita vírgula, aspas, número na correta e sem cabeçalho', () => {
    const text = '"Qual é o pH, a 25 °C, da água pura?",7,1,14,,1\nSoma de 2 e 2,"dizem ""4""",5,,,a,30\n'
    const { questions, errors } = parseQuizCsv(text)
    expect(errors).toEqual([])
    expect(questions[0]).toMatchObject({ prompt: 'Qual é o pH, a 25 °C, da água pura?', options: ['7', '1', '14'], answer: 0, seconds: 20 })
    expect(questions[1]).toMatchObject({ options: ['dizem "4"', '5'], answer: 0, seconds: 30 })
  })
  it('aponta a linha com problema e aproveita as outras', () => {
    const text = 'pergunta;a;b;c;d;correta;tempo\nBoa;x;y;;;B;\n;x;y;;;A;\nSem certa;x;y;;;;\nVazia;x;y;;;C;\nLenta;x;y;;;A;500\n'
    const { questions, errors } = parseQuizCsv(text)
    expect(questions).toHaveLength(1)
    expect(errors).toEqual([
      'Linha 3: falta a pergunta.',
      'Linha 4: a coluna "correta" precisa ser A, B, C ou D.',
      'Linha 5: a alternativa C marcada como certa está vazia.',
      'Linha 6: o tempo deve ir de 5 a 120 segundos.',
    ])
  })
  it('separa por tabulação e lida com quebra de linha dentro de aspas', () => {
    expect(splitCsv('a\tb\tc\n"x\ny"\tz\n')).toEqual([['a', 'b', 'c'], ['x\ny', 'z']])
  })
  it('entende arquivo salvo pelo Excel (Windows-1252)', () => {
    const bytes = new Uint8Array([0x51, 0x75, 0x69, 0x6d, 0x69, 0x63, 0x61, 0x20, 0xe9, 0x20, 0xf3, 0x74, 0x69, 0x6d, 0x61])
    expect(decodeCsv(bytes.buffer)).toBe('Quimica é ótima')
    expect(decodeCsv(new TextEncoder().encode('ácido').buffer as ArrayBuffer)).toBe('ácido')
  })
})

describe('perguntas', () => {
  it('compacta alternativas vazias mantendo a certa', () => {
    expect(compact({ prompt: ' P ', options: ['a', '', 'c', ''], answer: 2, seconds: 300 })).toEqual({ prompt: 'P', options: ['a', 'c'], answer: 1, seconds: 120 })
  })
  it('aponta o que falta', () => {
    expect(questionProblems({ prompt: '', options: ['a', '', '', ''], answer: 1, seconds: 20 })).toHaveLength(3)
    expect(questionProblems({ prompt: 'ok', options: ['a', 'b', '', ''], answer: 1, seconds: 20 })).toEqual([])
  })
  it('traz questão do banco sem o negrito', () => {
    expect(fromBank({ prompt: 'O **mol** é', options: ['a', 'b', 'c', 'd'], answer: 3 })).toMatchObject({ prompt: 'O mol é', answer: 3 })
    expect(fromBank({ prompt: 'x', options: ['a', 'b', 'c', 'd', 'e'], answer: 0 })).toBeNull()
  })
})
