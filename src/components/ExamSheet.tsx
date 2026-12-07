import { useEffect, useRef, useState } from 'react'
import { Blocks, Rich } from '../bank/Blocks'
import { AREAS, type AreaId } from '../content'
import { correctDisplayed, optionTotal, SOURCE_LABEL, type ExamItemQ, type ExamSource } from '../domain/exam'
import { displayedOptions } from '../domain/quiz'
import { useAuth } from '../services/auth'
import { printWithImages } from '../services/print'
import { Icon } from './Icon'
import { PrintBrand, Watermark } from './PrintBrand'

const LETTERS = 'ABCDE'

interface Props {
  items: ExamItemQ[]
  areas: AreaId[]
  source: ExamSource
  minutes: number
  onReshuffle(): void
  onBack(): void
}

function SheetQuestion({ item, n }: { item: ExamItemQ; n: number }) {
  const meta = (
    <p className="paper-question-meta">
      Questão {n} · {item.groupTitle}
      {item.kind === 'banco' && <> · {item.q.src}</>}
    </p>
  )
  if (item.kind === 'pdeq') {
    return (
      <li className="paper-question">
        {meta}
        <p className="paper-prompt">{item.prepared.question.prompt}</p>
        <ol className="paper-options">
          {displayedOptions(item.prepared).map((text, k) => (
            <li key={k}>
              <span className="paper-letter">{LETTERS[k]}</span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </li>
    )
  }
  const q = item.q
  return (
    <li className="paper-question paper-question-bank">
      {meta}
      {q.ctx && (
        <div className="paper-context">
          <Blocks blocks={q.ctx} />
        </div>
      )}
      <div className="paper-stem">
        <Blocks blocks={q.stem} />
      </div>
      {q.opts ? (
        <ol className="paper-options">
          {q.opts.map((text, k) => (
            <li key={k}>
              <span className="paper-letter">{LETTERS[k]}</span>
              <span>
                <Rich text={text} />
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="paper-note">Alternativas de A a {LETTERS[optionTotal(item) - 1]} na figura acima.</p>
      )}
    </li>
  )
}

/**
 * Simulado em folha: prévia na tela e versão para imprimir ou salvar em PDF,
 * com a logo no cabeçalho e a marca d'água do PDEQ em todas as páginas.
 */
export function ExamSheet({ items, areas, source, minutes, onReshuffle, onBack }: Props) {
  const { user } = useAuth()
  const [withKey, setWithKey] = useState(true)
  const [withName, setWithName] = useState(true)
  const [preparing, setPreparing] = useState(false)
  const paper = useRef<HTMLElement>(null)
  // A folha substitui a montagem na mesma rota: começa a leitura pelo topo.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [items])
  const areaNames = AREAS.filter((a) => areas.includes(a.id)).map((a) => a.name)
  const most = Math.max(...items.map(optionTotal))

  const print = async () => {
    setPreparing(true)
    await printWithImages(paper.current)
    setPreparing(false)
  }

  return (
    <div className="page exam-print">
      <div className="print-toolbar no-print">
        <div>
          <p className="eyebrow">Simulado para imprimir</p>
          <h1 className="print-toolbar-title">Sua prova está pronta</h1>
          <p className="muted">
            Na janela de impressão, escolha a impressora ou <strong>Salvar como PDF</strong>. Para a folha sair limpa,
            desmarque “Cabeçalhos e rodapés” nas opções.
          </p>
        </div>
        <div className="print-options">
          <label className="check">
            <input type="checkbox" checked={withKey} onChange={(e) => setWithKey(e.target.checked)} />
            Gabarito na última página
          </label>
          {user && (
            <label className="check">
              <input type="checkbox" checked={withName} onChange={(e) => setWithName(e.target.checked)} />
              Preencher meu nome
            </label>
          )}
        </div>
        <div className="print-actions">
          <button type="button" className="btn btn-primary" disabled={preparing} onClick={() => void print()}>
            <Icon name="print" size={18} /> {preparing ? 'Preparando as figuras…' : 'Imprimir ou salvar PDF'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onReshuffle}>
            <Icon name="refresh" size={18} /> Sortear outras questões
          </button>
          <button type="button" className="btn-text" onClick={onBack}>
            <Icon name="arrowLeft" size={16} /> Voltar à montagem
          </button>
        </div>
      </div>

      <article className="paper" aria-label="Prévia da folha impressa" ref={paper}>
        <Watermark />
        <PrintBrand
          title="Simulado de Química"
          student={withName ? user?.name : null}
          details={
            <>
              {items.length} questões · {SOURCE_LABEL[source]} · {areaNames.join(', ')} · tempo sugerido: {minutes} min
            </>
          }
        />

        <p className="paper-instructions">
          Leia cada questão com atenção e marque uma única alternativa. Ao final, passe as respostas para a folha de
          respostas.
        </p>

        <ol className="paper-questions">
          {items.map((item, i) => (
            <SheetQuestion key={item.id} item={item} n={i + 1} />
          ))}
        </ol>

        <section className="paper-answers" aria-labelledby="folha-respostas">
          <h2 id="folha-respostas" className="paper-section-title">
            Folha de respostas
          </h2>
          <ol className="paper-answer-grid">
            {items.map((item, i) => (
              <li key={item.id}>
                <span className="paper-answer-n">{i + 1}</span>
                {Array.from({ length: most }, (_, k) => (
                  <span key={k} className="paper-bubble" data-off={k >= optionTotal(item) || undefined}>
                    {LETTERS[k]}
                  </span>
                ))}
              </li>
            ))}
          </ol>
        </section>

        {withKey && (
          <section className="paper-key" aria-labelledby="gabarito">
            <h2 id="gabarito" className="paper-section-title">
              Gabarito
            </h2>
            <ol className="paper-key-list">
              {items.map((item, i) => (
                <li key={item.id}>
                  <strong>
                    {i + 1}. {LETTERS[correctDisplayed(item)]}
                  </strong>{' '}
                  {item.kind === 'pdeq' ? item.prepared.question.explanation : <span className="muted">{item.q.src}</span>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </article>
    </div>
  )
}
