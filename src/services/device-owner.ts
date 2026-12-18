/**
 * Desempenho, banco de questões e flashcards ficam no navegador. Num computador
 * compartilhado (laboratório), o próximo estudante que entrar não pode ver nem
 * misturar o que o anterior fez: quando outra conta entra, esses dados são
 * apagados deste aparelho. Quem usa o próprio celular não perde nada.
 */
const OWNER_KEY = 'pdeq:dono'
const PERSONAL_KEYS = ['pdeq:progresso:v1', 'pdeq:banco:v1', 'pdeq:flashcards:v1']

/** Devolve true se apagou dados de outra pessoa (a página precisa recarregar). */
export function claimDevice(userId: string): boolean {
  try {
    const owner = localStorage.getItem(OWNER_KEY)
    localStorage.setItem(OWNER_KEY, userId)
    // Primeira vez com esta proteção: o que já estava no aparelho fica com quem entrou.
    if (!owner || owner === userId) return false
    const had = PERSONAL_KEYS.some((k) => localStorage.getItem(k) !== null)
    PERSONAL_KEYS.forEach((k) => localStorage.removeItem(k))
    return had
  } catch {
    return false
  }
}
