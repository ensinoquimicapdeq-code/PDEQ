import { Link, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PrintBrand, Watermark } from '../components/PrintBrand'
import { QuestionCard } from '../components/QuestionCard'
import { ButtonLink, EmptyState, Meter, PageHeader } from '../components/ui'
import { QUESTION_BY_ID, TOPIC_BY_ID } from '../content'
import { scoreExam } from '../domain/progress'
import { formatDuration } from '../domain/format'
import { percent } from '../domain/quiz'
import { useAuth } from '../services/auth'
import { useProgress } from '../services/progress-store'

export default function ExamResultPage() {
  const { examId } = useParams()
  const [progress] = useProgress()
  const { user } = useAuth()
  const exam = progress.exams.find((e) => e.id === examId)

  if (!exam) {
    return (
      <div className="page">
        <EmptyState title="Esse simulado não está neste aparelho.">
          <p>Os resultados ficam salvos no navegador em que a prova foi feita.</p>
          <ButtonLink to="/simulado">Montar um simulado</ButtonLink>
        </EmptyState>
      </div>
    )
  }

  const s = scoreExam(exam, QUESTION_BY_ID)
  const date = new Date(exam.at).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })
  const topics = Object.entries(s.byTopic).sort((a, b) => percent(a[1].correct, a[1].total) - percent(b[1].correct, b[1].total))

  return (
    <div className="page exam-result">
      <div className="print-only">
        <Watermark />
        <PrintBrand
          title="Resultado do simulado"
          student={user?.name}
          date={new Date(exam.at).toLocaleDateString('pt-BR')}
          details={`${s.correct} de ${s.total} acertos · nota ${s.score}% · tempo ${formatDuration(exam.durationSec)}`}
        />
      </div>
      <Link to="/desempenho" className="back-link no-print">
        <Icon name="arrowLeft" size={18} /> Desempenho
      </Link>
      <PageHeader eyebrow={`Simulado · ${date}`} title="Resultado do simulado">
        <div className="score-line">
          <p className="result-score">
            {s.correct}
            <span>/{s.total}</span>
          </p>
          <dl className="score-facts mono">
            <div>
              <dt>Nota</dt>
              <dd>{s.score}%</dd>
            </div>
            <div>
              <dt>Em branco</dt>
              <dd>{s.blank}</dd>
            </div>
            <div>
              <dt>Tempo</dt>
              <dd>{formatDuration(exam.durationSec)}</dd>
            </div>
          </dl>
        </div>
      </PageHeader>

      <section className="block" aria-labelledby="by-topic">
        <h2 id="by-topic" className="block-title">
          Acertos por tema
        </h2>
        <ul className="topic-bars">
          {topics.map(([topicId, t]) => {
            const topic = TOPIC_BY_ID.get(topicId)
            if (!topic) return null
            const value = percent(t.correct, t.total)
            return (
              <li key={topicId} data-area={topic.area}>
                <Link to={`/conteudos/${topicId}`}>{topic.title}</Link>
                <Meter value={value} label={`Acertos em ${topic.title}`} />
                <span className="mono">
                  {t.correct}/{t.total}
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="block" aria-labelledby="review">
        <h2 id="review" className="block-title">
          Correção comentada
        </h2>
        <div className="review-list">
          {exam.items.map((item, i) => {
            const q = QUESTION_BY_ID.get(item.questionId)
            if (!q) return null
            return (
              <QuestionCard
                key={q.id}
                prepared={{ question: q, order: q.options.map((_, k) => k) }}
                chosen={item.chosen}
                revealed
                heading={`Questão ${i + 1} · ${TOPIC_BY_ID.get(q.topic)?.title ?? ''}`}
              />
            )
          })}
        </div>
      </section>

      <div className="practice-actions no-print">
        <ButtonLink to="/simulado" icon="play">
          Fazer outro simulado
        </ButtonLink>
        <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
          <Icon name="print" size={18} /> Imprimir resultado
        </button>
      </div>
    </div>
  )
}
