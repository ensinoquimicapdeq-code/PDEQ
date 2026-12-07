import { useEffect, useState } from 'react'
import { AREAS, TOPIC_BY_ID, type AreaId } from '../content'
import { displayedOptions, type PreparedQuestion } from '../domain/quiz'
import { useAuth } from '../services/auth'
import { Icon } from './Icon'
import { PrintBrand, Watermark } from './PrintBrand'

const LETTERS = 'ABCDE'

interface Props {
  items: PreparedQuestion[]
  areas: AreaId[]
  minutes: number
  onReshuffle(): void
  onBack(): void
}

/**
 * Simulado em folha: prévia na tela e versão para imprimir ou salvar em PDF,
 * com a logo no cabeçalho e a marca d'água do PDEQ em todas as páginas.
 */
export function ExamSheet({ items, areas, minutes, onReshuffle, onBack }: Props) {
  const { user } = useAuth()
  const [withKey, setWithKey] = useState(true)
  const [withName, setWithName] = useState(true)
  // A folha substitui a montagem na mesma rota: começa a leitura pelo topo.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [items])
  const areaNames = AREAS.filter((a) => areas.includes(a.id)).map((a) => a.name)
  const most = Math.max(...items.map((p) => p.question.options.length))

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
            Gabarito comentado na última página
          </label>
          {user && (
            <label className="check">
              <input type="checkbox" checked={withName} onChange={(e) => setWithName(e.target.checked)} />
              Preencher meu nome
            </label>
          )}
        </div>
        <div className="print-actions">
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Icon name="print" size={18} /> Imprimir ou salvar PDF
          </button>
          <button type="button" className="btn btn-ghost" onClick={onReshuffle}>
            <Icon name="refresh" size={18} /> Sortear outras questões
          </button>
          <button type="button" className="btn-text" onClick={onBack}>
            <Icon name="arrowLeft" size={16} /> Voltar à montagem
          </button>
        </div>
      </div>

      <article className="paper" aria-label="Prévia da folha impressa">
        <Watermark />
        <PrintBrand
          title="Simulado de Química"
          student={withName ? user?.name : null}
          details={
            <>
              {items.length} questões · {areaNames.join(', ')} · tempo sugerido: {minutes} min
            </>
          }
        />

        <p className="paper-instructions">
          Leia cada questão com atenção e marque uma única alternativa. Ao final, passe as respostas para a folha de
          respostas.
        </p>

        <ol className="paper-questions">
          {items.map((p, i) => (
            <li key={p.question.id} className="paper-question">
              <p className="paper-question-meta">
                Questão {i + 1} · {TOPIC_BY_ID.get(p.question.topic)?.title}
              </p>
              <p className="paper-prompt">{p.question.prompt}</p>
              <ol className="paper-options">
                {displayedOptions(p).map((text, k) => (
                  <li key={k}>
                    <span className="paper-letter">{LETTERS[k]}</span>
                    <span>{text}</span>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>

        <section className="paper-answers" aria-labelledby="folha-respostas">
          <h2 id="folha-respostas" className="paper-section-title">
            Folha de respostas
          </h2>
          <ol className="paper-answer-grid">
            {items.map((p, i) => (
              <li key={p.question.id}>
                <span className="paper-answer-n">{i + 1}</span>
                {Array.from({ length: most }, (_, k) => (
                  <span key={k} className="paper-bubble" data-off={k >= p.question.options.length || undefined}>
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
              Gabarito comentado
            </h2>
            <ol className="paper-key-list">
              {items.map((p, i) => (
                <li key={p.question.id}>
                  <strong>
                    {i + 1}. {LETTERS[p.order.indexOf(p.question.answer)]}
                  </strong>{' '}
                  {p.question.explanation}
                </li>
              ))}
            </ol>
          </section>
        )}
      </article>
    </div>
  )
}
