import { Link } from 'react-router-dom'
import { AtomBalance } from '../components/AtomBalance'
import { Icon } from '../components/Icon'
import { ButtonLink, TopicLabel } from '../components/ui'
import { AREAS, QUESTIONS, SIMULATIONS, TOPICS, questionsOf, topicsOf } from '../content'
import { suggestTopics } from '../domain/progress'
import { useProgress } from '../services/progress-store'

export default function HomePage() {
  const [progress] = useProgress()
  const started = Object.keys(progress.answers).length > 0
  const suggestions = started ? suggestTopics(progress, TOPICS, questionsOf, 3) : []

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Cursos técnicos · IFMA Campus Monte Castelo</p>
          <h1>
            Nada se perde.
            <br />
            <span className="hero-accent">Tudo se pratica.</span>
          </h1>
          <p className="lead">
            Conteúdos de Química Geral, Físico-Química e Orgânica, exercícios comentados, simulados e simulações para
            estudar no celular ou no computador.
          </p>
          <div className="hero-actions">
            <ButtonLink to="/conteudos" icon="arrowRight">
              Escolher um tema
            </ButtonLink>
            <ButtonLink to="/simulado" variant="ghost">
              Fazer um simulado
            </ButtonLink>
          </div>
          <p className="hero-note mono">
            {TOPICS.length} temas · {QUESTIONS.length} questões comentadas · progresso salvo neste aparelho
          </p>
        </div>
        <AtomBalance />
      </section>

      {started && (
        <section className="block" aria-labelledby="continue-title">
          <div className="block-head">
            <h2 id="continue-title">Para revisar agora</h2>
            <Link to="/desempenho" className="block-link">
              Ver desempenho <Icon name="arrowRight" size={16} />
            </Link>
          </div>
          <div className="reagent-grid">
            {suggestions.map(({ topic }) => (
              <TopicLabel key={topic.id} topic={topic} progress={progress} />
            ))}
          </div>
        </section>
      )}

      <section className="block" aria-labelledby="areas-title">
        <div className="block-head">
          <h2 id="areas-title">Estude por área</h2>
          <Link to="/conteudos" className="block-link">
            Todos os temas <Icon name="arrowRight" size={16} />
          </Link>
        </div>
        <div className="area-shelf">
          {AREAS.map((area) => {
            const topics = topicsOf(area.id)
            return (
              <Link key={area.id} to={`/conteudos?area=${area.id}`} className="area-card" data-area={area.id}>
                <span className="area-card-count mono">{topics.length} temas</span>
                <span className="area-card-name">{area.name}</span>
                <span className="area-card-desc">{area.description}</span>
                <span className="area-card-topics">
                  {topics.map((t) => (
                    <span key={t.id}>{t.title}</span>
                  ))}
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="block" aria-labelledby="sims-title">
        <div className="block-head">
          <h2 id="sims-title">Teste antes de decorar</h2>
          <Link to="/simulacoes" className="block-link">
            Todas as simulações <Icon name="arrowRight" size={16} />
          </Link>
        </div>
        <div className="sim-row">
          {SIMULATIONS.map((s) => (
            <Link key={s.id} to={`/simulacoes/${s.id}`} className="sim-card">
              <span className="sim-mark mono">{s.mark}</span>
              <span className="sim-title">{s.title}</span>
              <span className="sim-desc">{s.description}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="bank-strip" aria-labelledby="bank-title">
        <div>
          <p className="eyebrow">Banco de questões</p>
          <h2 id="bank-title">Mais de 900 questões de vestibular</h2>
          <p>
            Separadas por assunto e por instituição. Filtre o que quer treinar, responda e confira o gabarito na hora.
          </p>
        </div>
        <ButtonLink to="/questoes" icon="arrowRight">
          Abrir o banco
        </ButtonLink>
      </section>

      <section className="exam-strip" aria-labelledby="exam-title">
        <div>
          <h2 id="exam-title">Simulado com correção na hora</h2>
          <p>
            Escolha as áreas e a quantidade de questões. No fim, você vê a nota, os acertos por tema e a explicação de
            cada questão.
          </p>
        </div>
        <ButtonLink to="/simulado" icon="play">
          Montar simulado
        </ButtonLink>
      </section>
    </div>
  )
}
