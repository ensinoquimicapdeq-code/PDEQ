import { Link } from 'react-router-dom'
import { ButtonLink, Meter } from '../components/ui'
import { AREAS } from '../content'
import { CHAPTERS, INDEX } from './catalog'
import { tally, type Attempts } from './store'

/** Resumo do banco de questões na página Desempenho. */
export function BankProgress({ attempts }: { attempts: Attempts }) {
  const all = tally(INDEX, attempts)
  const wrong = all.solved - all.right

  if (all.solved === 0) {
    return (
      <section className="block" aria-labelledby="bank-progress-title">
        <h2 id="bank-progress-title" className="block-title">
          Banco de questões
        </h2>
        <p className="muted">
          Nenhuma questão de vestibular resolvida ainda. <Link to="/questoes">Abrir o banco</Link>.
        </p>
      </section>
    )
  }

  const byChapter = CHAPTERS.map((chapter) => ({ chapter, t: tally(INDEX.filter((row) => row.chapter === chapter.id), attempts) })).filter(
    ({ t }) => t.solved > 0,
  )

  return (
    <section className="block" aria-labelledby="bank-progress-title">
      <h2 id="bank-progress-title" className="block-title">
        Banco de questões
      </h2>
      <dl className="stats stats-3">
        <div>
          <dt>Questões resolvidas</dt>
          <dd className="mono">
            {all.solved}
            <small>/{all.total}</small>
          </dd>
        </div>
        <div>
          <dt>Acerto na última tentativa</dt>
          <dd className="mono">{all.score}%</dd>
        </div>
        <div>
          <dt>Para refazer</dt>
          <dd className="mono">{wrong}</dd>
        </div>
      </dl>

      {AREAS.map((area) => {
        const rows = byChapter.filter(({ chapter }) => chapter.area === area.id)
        if (rows.length === 0) return null
        return (
          <div key={area.id} className="area-bars" data-area={area.id}>
            <h3>{area.name}</h3>
            <ul className="topic-bars">
              {rows.map(({ chapter, t }) => (
                <li key={chapter.id}>
                  <Link to={`/questoes?assunto=${chapter.id}`}>{chapter.title}</Link>
                  <Meter value={t.score} label={`Acerto em ${chapter.title}`} />
                  <span className="mono">
                    {t.right}/{t.solved}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )
      })}

      <div className="practice-actions bank-progress-actions">
        {wrong > 0 && (
          <ButtonLink to="/questoes?situacao=erradas" icon="arrowRight">
            Refazer as que errei
          </ButtonLink>
        )}
        <ButtonLink to="/questoes?situacao=novas" variant="ghost">
          Ver as não resolvidas
        </ButtonLink>
      </div>
    </section>
  )
}
