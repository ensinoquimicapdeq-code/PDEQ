/**
 * Imprime a página depois de carregar todas as figuras de `root`.
 * As figuras do banco usam carregamento sob demanda e sairiam em branco no papel.
 */
export async function printWithImages(root: ParentNode | null = document) {
  if (root) {
    const images = [...root.querySelectorAll('img')]
    for (const img of images) img.loading = 'eager'
    await Promise.all(
      images.map(
        (img) =>
          new Promise<void>((done) => {
            if (img.complete && img.naturalWidth) return done()
            img.addEventListener('load', () => done(), { once: true })
            img.addEventListener('error', () => done(), { once: true })
            setTimeout(done, 8000)
          }),
      ),
    )
  }
  window.print()
}
