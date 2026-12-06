import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { QuestionCard } from '../components/QuestionCard'
import { ButtonLink, Meter } from '../components/ui'
import { TOPICS, TOPIC_BY_ID, questionsOf } from '../content'
import { recordAnswer } from '../domain/progress'
import { isCorrect, percent, prepareQuestion, shuffle } from '../domain/quiz'
import { nowISO, useProgress } from '../services/progress-store'
import NotFoundPage from './NotFoundPage'

export default function PracticePage() {
  const { topicId = '' } = useParams()
  const topic = TOPIC_BY_ID.get(topicId)
  if (!topic) return <NotFoundPage />
  return <Practice key={topicId} topicId={topicId} />
}

function Practice({ topicId }: { topicId: string }) {
  const topic = TOPIC_BY_ID.get(topicId)!
  const [, update] = useProgress()
  // Nova ordem de questões e alternativas a cada rodada.
  const makeItems = () => shuffle(questionsOf(topicId)).map((q) => prepareQuestion(q))
  const [items, setItems] = useState(makeItems)
  const [index, setIndex] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [results, setResults] = useState<boolean[]>([])

  const done = index >= items.length
  const current = items[index]

  const confirm = () => {
    if (chosen === null) return
    const ok = isCorrect(current, chosen)
    update((p) => recordAnswer(p, current.question.id, ok, nowISO()))
    setResults((r) => [...r, ok])
    setRevealed(true)
  }

  const advance = () => {
    setIndex((i) => i + 1)
    setChosen(null)
    setRevealed(false)
  }

  const restart = () => {
    setItems(makeItems())
    setIndex(0)
    setChosen(null)
    setRevealed(false)
    setResults([])
  }

  const right = results.filter(Boolean).length
  const sameArea = TOPICS.filter((t) => t.area === topic.area)
  const nextTopic = sameArea[sameArea.indexOf(topic) + 1]

  return (
    <div className="page practice" data-area={topic.area}>
      <div className="practice-top">
        <Link to={`/conteudos/${topic.id}`} className="back-link">
          <Icon name="arrowLeft" size={18} /> {topic.title}
        </Link>
        <div className="practice-progress">
          <span className="mono">
            {Math.min(index + 1, items.length)}/{items.length}
          </span>
          <Meter value={percent(index + (revealed ? 1 : 0), items.length)} label="Progresso nos exercícios" />
        </div>
      </div>

      {!done ? (
        <>
          <QuestionCard
            key={current.question.id}
            prepared={current}
            chosen={chosen}
            revealed={revealed}
            onChoose={setChosen}
            heading={`Questão ${index + 1}`}
          />
          <div className="action-bar">
            {!revealed ? (
              <button type="button" className="btn btn-primary" disabled={chosen === null} onClick={confirm}>
                Confirmar resposta
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={advance} autoFocus>
                {index + 1 < items.length ? 'Próxima questão' : 'Ver resultado'}
                <Icon name="arrowRight" size={18} />
              </button>
            )}
          </div>
        </>
      ) : (
        <section className="result-card" aria-labelledby="result-title">
          <p className="eyebrow">Resultado</p>
          <h1 id="result-title" className="result-score">
            {right}
            <span>/{items.length}</span>
          </h1>
          <p className="lead">
            {right === items.length
              ? 'Você acertou todas. Siga para o próximo tema ou teste-se num simulado.'
              : right >= items.length * 0.7
                ? 'Bom resultado. Releia as explicações das que errou e refaça para fixar.'
                : 'Volte à aula, revise os exemplos resolvidos e tente de novo. As alternativas mudam de ordem.'}
          </p>
          <ol className="result-dots" aria-label="Acertos por questão">
            {results.map((ok, i) => (
              <li key={i} className={ok ? 'ok' : 'miss'}>
                <span className="visually-hidden">
                  Questão {i + 1}: {ok ? 'certa' : 'errada'}
                </span>
              </li>
            ))}
          </ol>
          <div className="practice-actions">
            <button type="button" className="btn btn-primary" onClick={restart}>
              <Icon name="refresh" size={18} /> Refazer exercícios
            </button>
            <ButtonLink to={`/conteudos/${topic.id}`} variant="ghost">
              Voltar à aula
            </ButtonLink>
          </div>
          {nextTopic && (
            <Link to={`/conteudos/${nextTopic.id}`} className="next-topic">
              Próximo tema: {nextTopic.title} <Icon name="arrowRight" size={16} />
            </Link>
          )}
        </section>
      )}
    </div>
  )
}
