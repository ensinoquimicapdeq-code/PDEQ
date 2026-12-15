import { Link, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { RichText } from '../components/RichText'
import { ButtonLink, Meter, PageHeader } from '../components/ui'
import { AREA_BY_ID, SIMULATION_BY_ID, TOPICS, TOPIC_BY_ID, questionsOf, type Block } from '../content'
import { markStudied, masteryOf, unmarkStudied } from '../domain/progress'
import { nowISO, useProgress } from '../services/progress-store'
import { decksOfTopic } from '../content/flashcards'
import NotFoundPage from './NotFoundPage'

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case 'p':
      return (
        <p>
          <RichText text={block.text} />
        </p>
      )
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul'
      return (
        <Tag className="lesson-list">
          {block.items.map((item, i) => (
            <li key={i}>
              <RichText text={item} />
            </li>
          ))}
        </Tag>
      )
    }
    case 'key':
      return (
        <aside className="lesson-key">
          <span className="lesson-key-label mono">Atenção</span>
          <p>
            <RichText text={block.text} />
          </p>
        </aside>
      )
    case 'formula':
      return (
        <figure className="lesson-formula">
          <span className="mono">{block.text}</span>
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      )
    case 'example':
      return (
        <div className="lesson-example">
          <p className="lesson-example-title">
            <span className="mono">Exemplo</span> {block.title}
          </p>
          <ol>
            {block.steps.map((s, i) => (
              <li key={i}>
                <RichText text={s} />
              </li>
            ))}
          </ol>
        </div>
      )
    case 'table':
      return (
        <div className="table-wrap">
          <table className="lesson-table">
            <thead>
              <tr>
                {block.head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>
                      <RichText text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
  }
}

export default function TopicPage() {
  const { topicId = '' } = useParams()
  const [progress, update] = useProgress()
  const topic = TOPIC_BY_ID.get(topicId)
  if (!topic) return <NotFoundPage />

  const questions = questionsOf(topic.id)
  const m = masteryOf(progress, questions)
  const studied = Boolean(progress.studied[topic.id])
  const sameArea = TOPICS.filter((t) => t.area === topic.area)
  const position = sameArea.indexOf(topic)
  const nextTopic = sameArea[position + 1]
  const sim = topic.simulation ? SIMULATION_BY_ID[topic.simulation] : null

  return (
    <div className="page topic" data-area={topic.area}>
      <nav className="crumbs" aria-label="Você está em">
        <Link to="/conteudos">Conteúdos</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/conteudos?area=${topic.area}`}>{AREA_BY_ID[topic.area].name}</Link>
      </nav>

      <PageHeader
        area={topic.area}
        eyebrow={`${AREA_BY_ID[topic.area].name} · tema ${position + 1} de ${sameArea.length}`}
        title={topic.title}
        lead={topic.summary}
      />

      <div className="topic-layout">
        <aside className="topic-side">
          <nav aria-label="Seções do tema" className="toc">
            <p className="toc-title mono">Neste tema</p>
            <ol>
              {topic.sections.map((s, i) => (
                <li key={s.title}>
                  <a href={`#secao-${i + 1}`}>{s.title}</a>
                </li>
              ))}
              <li>
                <a href="#praticar">Praticar</a>
              </li>
            </ol>
          </nav>
          <div className="side-card">
            <p className="mono side-label">Seu domínio</p>
            <p className="side-score">{m.answered ? `${m.score}%` : '—'}</p>
            <Meter value={m.score} label="Domínio do tema" />
            <p className="side-note">
              {m.answered
                ? `${m.mastered} de ${m.total} questões certas na última tentativa.`
                : `${m.total} questões esperando por você.`}
            </p>
          </div>
        </aside>

        <article className="lesson">
          <p className="in-practice">
            <span className="mono">No curso técnico</span>
            {topic.inPractice}
          </p>

          {topic.youtubeId && (
            <div className="video">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${topic.youtubeId}`}
                title={`Videoaula: ${topic.title}`}
                loading="lazy"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {topic.sections.map((section, i) => (
            <section key={section.title} id={`secao-${i + 1}`} className="lesson-section">
              <h2>{section.title}</h2>
              {section.blocks.map((block, j) => (
                <BlockView key={j} block={block} />
              ))}
            </section>
          ))}

          {sim && (
            <Link to={`/simulacoes/${sim.id}`} className="lesson-sim">
              <span className="sim-mark mono">{sim.mark}</span>
              <span>
                <span className="lesson-sim-title">{sim.title}</span>
                <span className="lesson-sim-desc">{sim.description}</span>
              </span>
              <Icon name="arrowRight" />
            </Link>
          )}

          <section id="praticar" className="practice-cta">
            <h2>Praticar</h2>
            <p>
              {questions.length} questões sobre {topic.title.toLowerCase()}, com a explicação logo depois de cada
              resposta.
            </p>
            <div className="practice-actions">
              <ButtonLink to={`/conteudos/${topic.id}/exercicios`} icon="arrowRight">
                Começar exercícios
              </ButtonLink>
              {decksOfTopic(topic.id).map((d) => (
                <Link key={d.id} to={`/flashcards/${d.id}`} className="btn btn-ghost">
                  <Icon name="star" size={18} /> Flashcards: {d.title}
                </Link>
              ))}
              <button
                type="button"
                className={`btn btn-ghost ${studied ? 'is-on' : ''}`}
                aria-pressed={studied}
                onClick={() =>
                  update((p) => (studied ? unmarkStudied(p, topic.id) : markStudied(p, topic.id, nowISO())))
                }
              >
                {studied && <Icon name="check" size={18} />}
                {studied ? 'Marcado como estudado' : 'Marcar como estudado'}
              </button>
            </div>
            {nextTopic && (
              <Link to={`/conteudos/${nextTopic.id}`} className="next-topic">
                Próximo tema: {nextTopic.title} <Icon name="arrowRight" size={16} />
              </Link>
            )}
          </section>
        </article>
      </div>
    </div>
  )
}
