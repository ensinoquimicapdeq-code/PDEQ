import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui'
import { SIMULATIONS, TOPICS } from '../content'

export default function SimulationsPage() {
  return (
    <div className="page">
      <PageHeader
        eyebrow="Simulações"
        title="Mexa nos números, veja a química"
        lead="Ferramentas para conferir contas, testar hipóteses e enxergar o que a aula descreve. Funcionam no celular."
      />
      <div className="sim-grid">
        {SIMULATIONS.map((s) => {
          const related = TOPICS.filter((t) => t.simulation === s.id)
          return (
            <Link key={s.id} to={`/simulacoes/${s.id}`} className="sim-card sim-card-large">
              <span className="sim-mark mono">{s.mark}</span>
              <span className="sim-title">{s.title}</span>
              <span className="sim-desc">{s.description}</span>
              {related.length > 0 && (
                <span className="sim-related mono">Usada em: {related.map((t) => t.title).join(' · ')}</span>
              )}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
