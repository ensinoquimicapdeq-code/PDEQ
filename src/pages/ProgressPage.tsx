import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BankProgress } from '../bank/BankProgress'
import { clearAttempts, useAttempts } from '../bank/store'
import { Icon } from '../components/Icon'
import { ButtonLink, EmptyState, Meter, PageHeader } from '../components/ui'
import { AREAS, QUESTION_BY_ID, QUESTIONS, TOPICS, questionsOf } from '../content'
import { emptyProgress, masteryOf, scoreExam, suggestTopics } from '../domain/progress'
import { percent } from '../domain/quiz'
import { useProgress } from '../services/progress-store'
import { formatDuration } from '../domain/format'

export default function ProgressPage() {
  const [progress, update] = useProgress()
  const [confirmReset, setConfirmReset] = useState(false)
  const bank = useAttempts()
  const records = Object.values(progress.answers)
  const attempts = records.reduce((s, r) => s + r.attempts, 0)
  const hits = records.reduce((s, r) => s + r.correct, 0)
  const overall = masteryOf(progress, QUESTIONS)
  const studied = Object.keys(progress.studied).length
  const suggestions = suggestTopics(progress, TOPICS, questionsOf, 3)

  if (records.length === 0 && progress.exams.length === 0 && studied === 0 && Object.keys(bank).length === 0) {
    return (
      <div className="page">
        <PageHeader eyebrow="Desempenho" title="Seu desempenho aparece aqui" />
        <EmptyState title="Ainda não há respostas registradas.">
          <p>
            Resolva os exercícios de um tema, faça um simulado ou responda questões do banco. Cada resposta entra no seu
            histórico.
          </p>
          <div className="practice-actions">
            <ButtonLink to="/conteudos" icon="arrowRight">
              Escolher um tema
            </ButtonLink>
            <ButtonLink to="/simulado" variant="ghost">
              Fazer um simulado
            </ButtonLink>
            <ButtonLink to="/questoes" variant="ghost">
              Abrir o banco de questões
            </ButtonLink>
          </div>
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Desempenho"
        title="Como você está indo"
        lead="O domínio de cada tema conta as questões que você acertou na última vez em que as respondeu."
      />

      <dl className="stats">
        <div>
          <dt>Domínio geral</dt>
          <dd className="mono">{overall.score}%</dd>
        </div>
        <div>
          <dt>Questões respondidas</dt>
          <dd className="mono">
            {overall.answered}
            <small>/{overall.total}</small>
          </dd>
        </div>
        <div>
          <dt>Acertos em todas as tentativas</dt>
          <dd className="mono">{percent(hits, attempts)}%</dd>
        </div>
        <div>
          <dt>Temas estudados</dt>
          <dd className="mono">
            {studied}
            <small>/{TOPICS.length}</small>
          </dd>
        </div>
      </dl>

      {suggestions.length > 0 && (
        <section className="block" aria-labelledby="next-title">
          <h2 id="next-title" className="block-title">
            Próximos passos
          </h2>
          <ul className="suggestions">
            {suggestions.map(({ topic, mastery }) => (
              <li key={topic.id} data-area={topic.area}>
                <Link to={`/conteudos/${topic.id}`}>
                  <span className="suggestion-title">{topic.title}</span>
                  <span className="suggestion-why">
                    {mastery.answered
                      ? `Domínio de ${mastery.score}%. Revise a aula e refaça os exercícios.`
                      : 'Você ainda não praticou este tema.'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="block" aria-labelledby="areas-title">
        <h2 id="areas-title" className="block-title">
          Domínio por tema
        </h2>
        {AREAS.map((area) => (
          <div key={area.id} className="area-bars" data-area={area.id}>
            <h3>{area.name}</h3>
            <ul className="topic-bars">
              {TOPICS.filter((t) => t.area === area.id).map((t) => {
                const m = masteryOf(progress, questionsOf(t.id))
                return (
                  <li key={t.id}>
                    <Link to={`/conteudos/${t.id}`}>{t.title}</Link>
                    <Meter value={m.score} label={`Domínio em ${t.title}`} />
                    <span className="mono">{m.answered ? `${m.score}%` : '—'}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </section>

      <section className="block" aria-labelledby="exams-title">
        <h2 id="exams-title" className="block-title">
          Simulados
        </h2>
        {progress.exams.length === 0 ? (
          <p className="muted">
            Nenhum simulado feito ainda. <Link to="/simulado">Montar o primeiro</Link>.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Áreas</th>
                  <th scope="col">Acertos</th>
                  <th scope="col">Tempo</th>
                  <th scope="col">
                    <span className="visually-hidden">Ver</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {progress.exams.map((e) => {
                  // Simulados novos guardam o placar; os antigos (só PDEQ) são corrigidos aqui.
                  const s = e.result
                    ? { ...e.result, score: Math.round((100 * e.result.correct) / Math.max(e.result.total, 1)) }
                    : scoreExam(e, QUESTION_BY_ID)
                  return (
                    <tr key={e.id}>
                      <td className="mono">{new Date(e.at).toLocaleDateString('pt-BR')}</td>
                      <td>{e.areas.map((a) => AREAS.find((x) => x.id === a)?.short).join(', ')}</td>
                      <td className="mono">
                        {s.correct}/{s.total} ({s.score}%)
                      </td>
                      <td className="mono">{formatDuration(e.durationSec)}</td>
                      <td>
                        <Link to={`/simulado/${e.id}`}>Ver correção</Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <BankProgress attempts={bank} />

      <section className="block no-print" aria-labelledby="data-title">
        <h2 id="data-title" className="block-title">
          Seus dados
        </h2>
        <p className="muted">
          O progresso fica salvo só neste navegador. Para mostrar ao professor, imprima ou salve esta página em PDF.
        </p>
        <div className="practice-actions">
          <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
            <Icon name="print" size={18} /> Imprimir relatório
          </button>
          {!confirmReset ? (
            <button type="button" className="btn btn-danger" onClick={() => setConfirmReset(true)}>
              Apagar meu progresso
            </button>
          ) : (
            <span className="confirm-inline" role="alert">
              Apagar todas as respostas, simulados e questões do banco deste aparelho?
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  update(() => emptyProgress())
                  clearAttempts()
                  setConfirmReset(false)
                }}
              >
                Apagar
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmReset(false)}>
                Cancelar
              </button>
            </span>
          )}
        </div>
      </section>
    </div>
  )
}
