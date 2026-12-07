/** Cor da capa de cada turma: fixa para a turma, escolhida a partir do id. Todas com contraste AA para texto branco. */
const BANNERS = ['#2443c9', '#17845a', '#6e44c9', '#0e7a86', '#a3324a', '#9a5b06']

export function classColor(id: string): string {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return BANNERS[h % BANNERS.length]
}
