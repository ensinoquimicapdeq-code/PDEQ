// Só para o GitHub Pages, que não conhece as rotas do app: ao abrir /PDEQ/simulado
// direto, ele serve 404.html, e esta cópia do index.html abre o app na rota certa.
// No Netlify, quem faz isso é o [[redirects]] do netlify.toml.
import { copyFileSync } from 'node:fs'
copyFileSync('dist/index.html', 'dist/404.html')
console.log('404.html criado para as rotas do app')
