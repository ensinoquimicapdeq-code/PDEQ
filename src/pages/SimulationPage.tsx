import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/ui'
import { SIMULATION_BY_ID, TOPICS, type SimulationId } from '../content'
import NotFoundPage from './NotFoundPage'

// Cada simulação vira um arquivo separado: só é baixada quando aberta.
const VIEWS: Record<SimulationId, LazyExoticComponent<ComponentType>> = {
  balanceamento: lazy(() => import('../simulations/BalancerSim')),
  titulacao: lazy(() => import('../simulations/TitrationSim')),
  'massa-molar': lazy(() => import('../simulations/MolarMassSim')),
  'tabela-periodica': lazy(() => import('../simulations/PeriodicTableSim')),
}

export default function SimulationPage() {
  const { simId = '' } = useParams()
  const info = SIMULATION_BY_ID[simId as SimulationId]
  if (!info) return <NotFoundPage />
  const View = VIEWS[info.id]
  const related = TOPICS.filter((t) => t.simulation === info.id)

  return (
    <div className="page">
      <Link to="/simulacoes" className="back-link">
        <Icon name="arrowLeft" size={18} /> Simulações
      </Link>
      <PageHeader eyebrow="Simulação" title={info.title} lead={info.description} />
      <View />
      {related.length > 0 && (
        <aside className="related">
          <p className="mono related-label">Estude a teoria</p>
          <ul>
            {related.map((t) => (
              <li key={t.id} data-area={t.area}>
                <Link to={`/conteudos/${t.id}`}>{t.title}</Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  )
}
