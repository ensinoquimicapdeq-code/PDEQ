// O GitHub Pages não conhece as rotas do app. Ao abrir /PDEQ/simulado direto,
// ele serve 404.html; uma cópia do index.html faz o app abrir na rota certa.
import { copyFileSync } from 'node:fs'
copyFileSync('dist/index.html', 'dist/404.html')
console.log('404.html criado para as rotas do app')
