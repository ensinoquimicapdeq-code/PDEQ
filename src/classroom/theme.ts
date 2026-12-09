/** Tons do verde do IFMA (o vermelho fica só nos destaques). Cor da capa de cada turma: fixa para a turma, escolhida a partir do id. Todas com contraste AA para texto branco. */
const BANNERS = ['#1f7a35', '#2c6e49', '#0f5f3a', '#3c7d2a', '#1d6e30', '#255e3f']

export function classColor(id: string): string {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return BANNERS[h % BANNERS.length]
}
