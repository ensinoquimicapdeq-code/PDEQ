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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
