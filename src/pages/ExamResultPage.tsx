import { Link, useParams } from 'react-router-dom'
import { BankChoiceCard } from '../bank/BankChoiceCard'
import { CHAPTER_BY_ID, type Loaded } from '../bank/catalog'
import type { ChoiceQuestion } from '../bank/types'
import { useChapters } from '../bank/useLoaded'
import { Loading } from '../classroom/ui'
import { Icon } from '../components/Icon'
import { PrintBrand, Watermark } from '../components/PrintBrand'
import { QuestionCard } from '../components/QuestionCard'
import { ButtonLink, EmptyState, Meter, PageHeader } from '../components/ui'
import { QUESTION_BY_ID, TOPIC_BY_ID, type AreaId } from '../content'
import { BANK_GROUP, isBankId, scoreMixed, type Gradable } from '../domain/exam'
import { formatDuration } from '../domain/format'
import type { ExamRecord } from '../domain/progress'
import { percent } from '../domain/quiz'
import { useAuth } from '../services/auth'
import { printWithImages } from '../services/print'
import { useProgress } from '../services/progress-store'

const chapterOf = (id: string) => id.split(':')[0]

export default function ExamResultPage() {
  const { examId } = useParams()
  const [progress] = useProgress()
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
  return <ExamResult exam={exam} />
}

/** As questões de vestibular vêm do banco, carregado só com os assuntos da prova. */
function ExamResult({ exam }: { exam: ExamRecord }) {
  const chapters = [...new Set(exam.items.filter((i) => isBankId(i.questionId)).map((i) => chapterOf(i.questionId)))]
  const loaded = useChapters(chapters)
  if (loaded.status === 'carregando') {
    return (
      <div className="page">
        <Loading label="Carregando a correção…" />
      </div>
    )
  }
  if (loaded.status === 'erro') {
    return (
      <div className="page">
        <EmptyState title="Não foi possível carregar a correção.">
          <p>Verifique a internet e recarregue a página.</p>
        </EmptyState>
      </div>
    )
  }
  return <ResultView exam={exam} bank={loaded.data} />
}

interface Group {
  title: string
  area: AreaId
  to: string
}

function groupInfo(key: string): Group | undefined {
  if (key.startsWith(BANK_GROUP)) {
    const c = CHAPTER_BY_ID[key.slice(BANK_GROUP.length)]
    return c && { title: c.title, area: c.area, to: `/questoes?assunto=${c.id}` }
  }
  const t = TOPIC_BY_ID.get(key)
  return t && { title: t.title, area: t.area, to: `/conteudos/${t.id}` }
}

function ResultView({ exam, bank }: { exam: ExamRecord; bank: Loaded }) {
  const { user } = useAuth()
  const choice = (id: string) => {
    const q = bank.get(id)
    return q?.kind === 'multipla' ? (q as ChoiceQuestion) : undefined
  }
  const find = (id: string): Gradable | undefined => {
    if (isBankId(id)) {
      const q = choice(id)
      return q && { answer: q.ans, group: BANK_GROUP + chapterOf(id) }
    }
    const q = QUESTION_BY_ID.get(id)
    return q && { answer: q.answer, group: q.topic }
  }

  const s = scoreMixed(exam, find)
  const date = new Date(exam.at).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })
  const groups = Object.entries(s.byGroup).sort(
    (a, b) => percent(a[1].correct, a[1].total) - percent(b[1].correct, b[1].total),
  )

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
          Acertos por assunto
        </h2>
        <ul className="topic-bars">
          {groups.map(([key, t]) => {
            const g = groupInfo(key)
            if (!g) return null
            const value = percent(t.correct, t.total)
            return (
              <li key={key} data-area={g.area}>
                <Link to={g.to}>{g.title}</Link>
                <Meter value={value} label={`Acertos em ${g.title}`} />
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
          Correção
        </h2>
        <div className="review-list">
          {exam.items.map((item, i) => {
            if (isBankId(item.questionId)) {
              const q = choice(item.questionId)
              if (!q) return null
              const title = CHAPTER_BY_ID[chapterOf(item.questionId)]?.title ?? ''
              return (
                <BankChoiceCard
                  key={item.questionId}
                  q={q}
                  heading={`Questão ${i + 1} · ${title}`}
                  chosen={item.chosen}
                  revealed
                />
              )
            }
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
        <button type="button" className="btn btn-ghost" onClick={() => void printWithImages()}>
          <Icon name="print" size={18} /> Imprimir resultado
        </button>
      </div>
    </div>
  )
}
