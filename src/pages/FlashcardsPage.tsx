import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Molecule } from '../components/Molecule'
import { PageHeader } from '../components/ui'
import { DECKS, DECK_BY_ID, type Deck, type Flashcard } from '../content/flashcards'
import { MASTERED, masteredCount, sessionOrder } from '../domain/leitner'
import { useFlashcardBoxes } from '../services/flashcard-store'

export default function FlashcardsPage() {
  const { deckId } = useParams()
  const deck = deckId ? DECK_BY_ID.get(deckId) : undefined
  if (deckId && !deck) {
    return (
      <div className="page">
        <PageHeader eyebrow="Flashcards" title="Baralho não encontrado" />
        <Link to="/flashcards" className="btn btn-primary">
          Ver os baralhos
        </Link>
      </div>
    )
  }
  return deck ? <Study key={deck.id} deck={deck} /> : <DeckList />
}

/* ------------------------------------------------------------------ */
/* Lista                                                               */
/* ------------------------------------------------------------------ */

function DeckList() {
  const { boxes } = useFlashcardBoxes()
  return (
    <div className="page">
      <PageHeader eyebrow="Química Orgânica" title="Flashcards" lead="Olhe a estrutura, tente lembrar e vire o cartão." />
      <ul className="deck-grid">
        {DECKS.map((d) => {
          const done = masteredCount(d.cards, boxes)
          const preview = (d.cards.find((c) => c.id === d.cover) ?? d.cards.find((c) => c.molecules?.length))?.molecules?.[0]
          return (
            <li key={d.id}>
              <Link to={`/flashcards/${d.id}`} className="deck-card">
                <span className="deck-preview" aria-hidden="true">
                  {preview && <Molecule data={preview} size={0.8} />}
                </span>
                <span className="deck-title">{d.title}</span>
                <span className="deck-blurb">{d.blurb}</span>
                <span className="deck-meter" aria-label={`${done} de ${d.cards.length} dominados`}>
                  <span style={{ width: `${(100 * done) / d.cards.length}%` }} />
                </span>
                <span className="deck-count mono">
                  {done}/{d.cards.length} dominados
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="muted deck-note">
        Acertou, o cartão aparece menos; errou, ele volta logo. O progresso fica salvo neste aparelho.
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Estudo                                                              */
/* ------------------------------------------------------------------ */

function Study({ deck }: { deck: Deck }) {
  const { boxes, answer } = useFlashcardBoxes()
  const [queue, setQueue] = useState<Flashcard[]>(() => sessionOrder(deck.cards, boxes))
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [missed, setMissed] = useState<Flashcard[]>([])
  const card = queue[i]
  const cardRef = useRef<HTMLButtonElement>(null)

  const grade = useCallback(
    (knew: boolean) => {
      if (!card || !flipped) return
      answer(card.id, knew)
      if (!knew) setMissed((m) => [...m, card])
      setFlipped(false)
      setI((n) => n + 1)
      // o botão clicado fica desabilitado: o foco vai para o próximo cartão
      requestAnimationFrame(() => cardRef.current?.focus())
    },
    [answer, card, flipped],
  )

  const restart = (cards: Flashcard[]) => {
    setQueue(sessionOrder(cards, boxes))
    setMissed([])
    setI(0)
    setFlipped(false)
  }

  // Teclado: espaço vira; 1 = não sabia; 2 = sabia.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return
      if (e.key === ' ' && !(e.target instanceof HTMLElement && e.target.closest('button, a'))) {
        e.preventDefault()
        setFlipped((f) => !f)
      }
      if (e.key === '1') grade(false)
      if (e.key === '2') grade(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [grade])

  return (
    <div className="page study">
      <Link to="/flashcards" className="back-link">
        <Icon name="arrowLeft" size={16} /> Flashcards
      </Link>
      <div className="study-head">
        <h1 className="study-title">{deck.title}</h1>
        <span className="mono study-pos" aria-live="polite">
          {Math.min(i + 1, queue.length)}/{queue.length}
        </span>
      </div>
      <div className="study-bar" aria-hidden="true">
        <span style={{ width: `${(100 * i) / queue.length}%` }} />
      </div>

      {card ? (
        <>
          <button
            ref={cardRef}
            type="button"
            className={`flashcard${flipped ? ' is-flipped' : ''}`}
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? `Resposta: ${card.answer}. ${card.detail}` : `${card.prompt} Toque para ver a resposta.`}
          >
            <span className="flashcard-inner">
              <span className="flashcard-face flashcard-front" aria-hidden={flipped}>
                <span className="flashcard-prompt">{card.prompt}</span>
                <span className="flashcard-art">
                  {card.molecules?.map((m, k) => (
                    <Fragment key={m.name + k}>
                      {k > 0 && <span className="flashcard-vs">e</span>}
                      <Molecule data={m} />
                    </Fragment>
                  ))}
                  {card.text && <span className="flashcard-text">{card.text}</span>}
                </span>
                <span className="flashcard-hint">
                  <Icon name="refresh" size={16} /> Toque para virar
                </span>
              </span>
              <span className="flashcard-face flashcard-back" aria-hidden={!flipped}>
                <span className="flashcard-answer">{card.answer}</span>
                <span className="flashcard-detail">{card.detail}</span>
                {card.example && <span className="flashcard-example">{card.example}</span>}
                {card.molecules && card.molecules.length === 1 && (
                  <span className="flashcard-name">{card.molecules[0].name}</span>
                )}
              </span>
            </span>
          </button>

          <div className="study-actions">
            <button type="button" className="btn btn-ghost study-miss" disabled={!flipped} onClick={() => grade(false)}>
              <Icon name="close" size={18} /> Não sabia
            </button>
            <button type="button" className="btn btn-primary" disabled={!flipped} onClick={() => grade(true)}>
              <Icon name="check" size={18} /> Sabia
            </button>
          </div>
          <p className="study-keys muted">Teclado: espaço vira · 1 não sabia · 2 sabia</p>
        </>
      ) : (
        <div className="study-end">
          <p className="study-score">
            <span className="mono">{queue.length - missed.length}</span>/{queue.length}
          </p>
          <p className="study-end-text">
            {missed.length === 0 ? 'Você sabia todos. Mandou bem!' : `Você sabia ${queue.length - missed.length}. Revise os que faltaram.`}
          </p>
          <p className="muted">
            {masteredCount(deck.cards, boxes)} de {deck.cards.length} cartões dominados (caixa {MASTERED}).
          </p>
          <div className="study-end-actions">
            {missed.length > 0 && (
              <button type="button" className="btn btn-primary" onClick={() => restart(missed)}>
                <Icon name="refresh" size={18} /> Revisar os {missed.length} que errei
              </button>
            )}
            <button type="button" className={missed.length ? 'btn btn-ghost' : 'btn btn-primary'} onClick={() => restart(deck.cards)}>
              Outra rodada
            </button>
            <Link to={`/conteudos/${deck.topic}`} className="btn-text">
              Estudar o tema <Icon name="arrowRight" size={14} />
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
