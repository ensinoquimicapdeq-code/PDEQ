import { Link, useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Molecule } from '../components/Molecule'
import { DECKS } from '../content/flashcards'
import { PageHeader, TopicLabel } from '../components/ui'
import { AREAS, TOPICS, type AreaId } from '../content'
import { useProgress } from '../services/progress-store'

/** Ácido etanoico, do baralho de funções orgânicas */
const STRIP_MOLECULE = DECKS.flatMap((d) => d.cards).find((c) => c.id === 'fo-acido')!.molecules![0]

export default function ContentsPage() {
  const [progress] = useProgress()
  const [params, setParams] = useSearchParams()
  const selected = AREAS.find((a) => a.id === params.get('area'))?.id ?? null

  const select = (area: AreaId | null) => {
    setParams(area ? { area } : {}, { replace: true })
  }

  const areas = selected ? AREAS.filter((a) => a.id === selected) : AREAS

  return (
    <div className="page">
      <PageHeader
        eyebrow="Conteúdos"
        title="Escolha um tema"
        lead="Cada tema tem uma aula curta com exemplos resolvidos e uma lista de exercícios com explicação. A barra mostra quanto você já domina."
      />

      <div className="filter" role="group" aria-label="Filtrar por área">
        <button type="button" className="chip" aria-pressed={selected === null} onClick={() => select(null)}>
          Todas
        </button>
        {AREAS.map((a) => (
          <button
            key={a.id}
            type="button"
            className="chip"
            data-area={a.id}
            aria-pressed={selected === a.id}
            onClick={() => select(a.id)}
          >
            {a.short}
          </button>
        ))}
      </div>

      <Link to="/flashcards" className="flash-strip">
        <span className="flash-strip-art" aria-hidden="true">
          <Molecule data={STRIP_MOLECULE} size={0.7} />
        </span>
        <span className="flash-strip-text">
          <strong>Flashcards de Orgânica</strong>
          <span>Funções, cadeias, hibridização, isomeria e nomenclatura, com as estruturas desenhadas.</span>
        </span>
        <Icon name="arrowRight" />
      </Link>

      {areas.map((area) => {
        const topics = TOPICS.filter((t) => t.area === area.id)
        return (
          <section key={area.id} className="area-section" data-area={area.id} aria-labelledby={`area-${area.id}`}>
            <div className="area-section-head">
              <h2 id={`area-${area.id}`}>{area.name}</h2>
              <p>{area.description}</p>
            </div>
            <div className="reagent-grid">
              {topics.map((t, i) => (
                <TopicLabel key={t.id} topic={t} progress={progress} index={i + 1} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
