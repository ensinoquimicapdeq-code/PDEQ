import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/ui.css'
import './styles/pages.css'
import './styles/simulations.css'
import './styles/classroom.css'
import './styles/bank.css'
import './styles/flashcards.css'
import './styles/quiz.css'
import './styles/olympiad.css'
import './styles/campaign.css'
import './styles/print.css'
import App from './App'

// Depois de uma publicação nova, quem estava com o site aberto pede arquivos que não existem
// mais: recarrega uma vez para pegar a versão nova (sem entrar em ciclo).
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('pdeq:reload') ?? 0)
  if (Date.now() - last < 10_000) return
  event.preventDefault()
  sessionStorage.setItem('pdeq:reload', String(Date.now()))
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
