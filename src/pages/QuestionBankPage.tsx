import { memo, useCallback, useEffect, useMemo, useOptimistic, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BankQuestionCard } from '../bank/BankQuestionCard'
import { CHAPTERS, CHAPTER_BY_ID, INDEX, SOURCES } from '../bank/catalog'
import {
  EMPTY_FILTERS,
  PAGE_SIZE,
  activeCount,
  applyFilters,
  pageCount,
  pageSlice,
  pageWindow,
  parseFilters,
  serializeFilters,
  type FigureFilter,
  type Filters,
  type Status,
} from '../bank/filters'
import { tally, useAttempts, type Attempts } from '../bank/store'
import { KIND_LABEL, type IndexRow, type KindCode } from '../bank/types'
import { useChapters, useSearchIndex } from '../bank/useLoaded'
import { Icon } from '../components/Icon'
import { EmptyState, PageHeader } from '../components/ui'
import { AREAS } from '../content'

const KNOWN = new Set(CHAPTERS.map((c) => c.id))

/** Assuntos e questões de cada área, na ordem do banco. */
const GROUPS = AREAS.map((area) => {
  const chapters = CHAPTERS.filter((c) => c.area === area.id)
  const ids = new Set(chapters.map((c) => c.id))
  return { area, chapters, rows: INDEX.filter((row) => ids.has(row.chapter)) }
}).filter((g) => g.chapters.length > 0)

const STATUS_OPTIONS: Array<{ id: Status; label: string }> = [
  { id: 'todas', label: 'Todas' },
  { id: 'novas', label: 'Não resolvidas' },
  { id: 'certas', label: 'Acertei' },
  { id: 'erradas', label: 'Errei' },
]

const FIGURE_OPTIONS: Array<{ id: FigureFilter; label: string }> = [
  { id: '', label: 'Tanto faz' },
  { id: 'com', label: 'Com figura' },
  { id: 'sem', label: 'Sem figura' },
]

const KINDS = Object.keys(KIND_LABEL) as KindCode[]

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`

type Update = (patch: Partial<Filters>) => void

/* ---------- progresso por área ---------- */

function Spectrum({ filters, attempts, update }: { filters: Filters; attempts: Attempts; update: Update }) {
  const all = tally(INDEX, attempts)
  return (
    <section className="bank-spectrum" aria-label="Questões e progresso por área">
      <div className="bank-spectrum-bar">
        {GROUPS.map(({ area, chapters, rows }) => {
          const t = tally(rows, attempts)
          const ids = chapters.map((c) => c.id)
          const on = ids.every((id) => filters.chapters.includes(id))
          const toggle = () => {
            const others = filters.chapters.filter((id) => !ids.includes(id))
            update({ chapters: on ? others : [...others, ...ids] })
          }
          return (
            <button
              key={area.id}
              type="button"
              className="bank-spectrum-seg"
              data-area={area.id}
              style={{ flexGrow: rows.length }}
              aria-pressed={on}
              onClick={toggle}
            >
              <span className="bank-spectrum-fill" style={{ width: `${(t.solved / t.total) * 100}%` }} aria-hidden="true" />
              <span className="bank-spectrum-name">{area.short}</span>
              <span className="bank-spectrum-count mono">
                {t.solved}/{t.total}
                <span className="visually-hidden"> resolvidas</span>
              </span>
            </button>
          )
        })}
      </div>
      <p className="bank-spectrum-note mono">
        {all.solved > 0
          ? `Você resolveu ${plural(all.solved, 'questão', 'questões')} de ${all.total} · ${all.score}% de acerto`
          : 'Toque numa área para ver só as questões dela. Seu progresso fica salvo neste aparelho.'}
      </p>
    </section>
  )
}

/* ---------- filtros ---------- */

function SearchBox({ value, onSearch }: { value: string; onSearch: (text: string) => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    onSearch(String(data.get('busca') ?? ''))
  }
  return (
    <form className="bank-search" role="search" onSubmit={submit}>
      <label className="visually-hidden" htmlFor="bank-search">
        Buscar no enunciado
      </label>
      <input id="bank-search" name="busca" type="search" defaultValue={value} placeholder="Buscar no enunciado" enterKeyHint="search" autoComplete="off" />
      <button type="submit" aria-label="Buscar">
        <Icon name="search" size={20} />
      </button>
    </form>
  )
}

function Choice<T extends string>({
  legend,
  options,
  value,
  onChange,
  counts,
  columns,
}: {
  legend: string
  options: Array<{ id: T; label: string }>
  value: T
  onChange: (id: T) => void
  counts?: Record<string, number>
  columns: number
}) {
  return (
    <fieldset className="bank-group">
      <legend>{legend}</legend>
      <div className="bank-choice" role="radiogroup" aria-label={legend} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {options.map((option) => (
          <button key={option.id} type="button" role="radio" aria-checked={value === option.id} onClick={() => onChange(option.id)}>
            <span>{option.label}</span>
            {counts && <span className="mono">{counts[option.id]}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function ChapterGroups({ filters, update }: { filters: Filters; update: Update }) {
  const selected = new Set(filters.chapters)
  // Abertos de início: no computador, todos; no celular, só os que já têm algo marcado.
  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    const wide = typeof window !== 'undefined' && window.matchMedia('(min-width: 1001px)').matches
    return Object.fromEntries(GROUPS.map((g) => [g.area.id, wide || g.chapters.some((c) => selected.has(c.id))]))
  })

  const toggleChapter = (id: string) => update({ chapters: selected.has(id) ? filters.chapters.filter((c) => c !== id) : [...filters.chapters, id] })

  return (
    <fieldset className="bank-group">
      <legend>Assunto</legend>
      {GROUPS.map(({ area, chapters, rows }) => {
        const ids = chapters.map((c) => c.id)
        const picked = ids.filter((id) => selected.has(id)).length
        const all = picked === ids.length
        const toggleAll = () => {
          const others = filters.chapters.filter((id) => !ids.includes(id))
          update({ chapters: all ? others : [...others, ...ids] })
        }
        return (
          <details
            key={area.id}
            className="bank-area"
            data-area={area.id}
            open={open[area.id]}
            onToggle={(e) => {
              const isOpen = e.currentTarget.open
              setOpen((prev) => (prev[area.id] === isOpen ? prev : { ...prev, [area.id]: isOpen }))
            }}
          >
            <summary>
              <span className="bank-area-name">{area.name}</span>
              {picked > 0 && <span className="bank-badge mono">{picked}</span>}
              <span className="bank-area-count mono">{rows.length}</span>
            </summary>
            <ul>
              <li>
                <label className="bank-check bank-check-all">
                  <input type="checkbox" checked={all} onChange={toggleAll} />
                  <span>Todos de {area.short}</span>
                </label>
              </li>
              {chapters.map((chapter) => (
                <li key={chapter.id}>
                  <label className="bank-check">
                    <input type="checkbox" checked={selected.has(chapter.id)} onChange={() => toggleChapter(chapter.id)} />
                    <span>{chapter.title}</span>
                    <span className="mono">{chapter.count}</span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        )
      })}
    </fieldset>
  )
}

function FilterPanel({
  filters,
  attempts,
  update,
  open,
  onClose,
  resultLabel,
}: {
  filters: Filters
  attempts: Attempts
  update: Update
  open: boolean
  onClose: () => void
  resultLabel: string
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const active = activeCount(filters)
  const all = tally(INDEX, attempts)
  const statusCounts = { todas: all.total, novas: all.total - all.solved, certas: all.right, erradas: all.solved - all.right }

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('bank-locked')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('bank-locked')
    }
  }, [open, onClose])

  const toggleKind = (kind: KindCode) => update({ kinds: filters.kinds.includes(kind) ? filters.kinds.filter((k) => k !== kind) : [...filters.kinds, kind] })

  return (
    <aside id="bank-filters" className={`bank-filters${open ? ' is-open' : ''}`} aria-label="Filtros">
      <div className="bank-filters-head">
        <p>Filtros</p>
        <button ref={closeRef} type="button" className="bank-icon-btn" onClick={onClose} aria-label="Fechar filtros">
          <Icon name="close" />
        </button>
      </div>

      <div className="bank-filters-body">
        <SearchBox key={filters.text} value={filters.text} onSearch={(text) => update({ text })} />

        <Choice legend="Situação" options={STATUS_OPTIONS} value={filters.status} onChange={(status) => update({ status })} counts={statusCounts} columns={2} />

        <ChapterGroups filters={filters} update={update} />

        <div className="bank-group">
          <label htmlFor="bank-source">Instituição</label>
          <select id="bank-source" value={filters.source} onChange={(e) => update({ source: e.target.value })}>
            <option value="">Todas ({SOURCES.length})</option>
            {SOURCES.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name} ({s.count})
              </option>
            ))}
          </select>
        </div>

        <fieldset className="bank-group">
          <legend>Tipo de questão</legend>
          <div className="bank-chips">
            {KINDS.map((kind) => (
              <button key={kind} type="button" className="chip" aria-pressed={filters.kinds.includes(kind)} onClick={() => toggleKind(kind)}>
                {KIND_LABEL[kind]}
              </button>
            ))}
          </div>
        </fieldset>

        <Choice legend="Figuras" options={FIGURE_OPTIONS} value={filters.figure} onChange={(figure) => update({ figure })} columns={3} />
      </div>

      <div className="bank-filters-foot">
        <button type="button" className="btn btn-ghost" disabled={active === 0} onClick={() => update(EMPTY_FILTERS)}>
          Limpar filtros
        </button>
        <button type="button" className="btn btn-primary bank-filters-apply" onClick={onClose}>
          {resultLabel}
        </button>
      </div>
    </aside>
  )
}

/* ---------- filtros ligados ---------- */

function ActiveFilters({ filters, update }: { filters: Filters; update: Update }) {
  const chips: Array<{ key: string; label: ReactNode; remove: () => void }> = []
  const text = filters.text.trim()
  if (text) chips.push({ key: 'busca', label: <>“{text}”</>, remove: () => update({ text: '' }) })
  if (filters.status !== 'todas') {
    const label = STATUS_OPTIONS.find((s) => s.id === filters.status)?.label
    chips.push({ key: 'situacao', label, remove: () => update({ status: 'todas' }) })
  }
  for (const group of GROUPS) {
    const ids = group.chapters.map((c) => c.id)
    const picked = ids.filter((id) => filters.chapters.includes(id))
    if (picked.length === ids.length) {
      chips.push({ key: group.area.id, label: `${group.area.name} (tudo)`, remove: () => update({ chapters: filters.chapters.filter((id) => !ids.includes(id)) }) })
    } else {
      for (const id of picked) {
        chips.push({ key: id, label: CHAPTER_BY_ID[id].title, remove: () => update({ chapters: filters.chapters.filter((c) => c !== id) }) })
      }
    }
  }
  if (filters.source) chips.push({ key: 'inst', label: filters.source, remove: () => update({ source: '' }) })
  for (const kind of filters.kinds) {
    chips.push({ key: `tipo-${kind}`, label: KIND_LABEL[kind], remove: () => update({ kinds: filters.kinds.filter((k) => k !== kind) }) })
  }
  if (filters.figure) {
    chips.push({ key: 'figura', label: filters.figure === 'com' ? 'Com figura' : 'Sem figura', remove: () => update({ figure: '' }) })
  }
  if (chips.length === 0) return null
  return (
    <ul className="bank-active" aria-label="Filtros ligados">
      {chips.map((chip) => (
        <li key={chip.key}>
          <button type="button" onClick={chip.remove}>
            <span>{chip.label}</span>
            <Icon name="close" size={14} title="Remover filtro" />
          </button>
        </li>
      ))}
    </ul>
  )
}

/* ---------- lista ---------- */

function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="bank-notice mono" role="status">
      {children}
    </p>
  )
}

function LoadError() {
  return (
    <EmptyState title="Não deu para carregar">
      <p>As questões não chegaram. Confira a conexão e tente de novo.</p>
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
        <Icon name="refresh" size={18} /> Recarregar
      </button>
    </EmptyState>
  )
}

/** Só refaz os cartões quando a página de resultados ou o histórico mudam, não a cada toque num filtro. */
const Cards = memo(function Cards({ rows, attempts }: { rows: IndexRow[]; attempts: Attempts }) {
  const state = useChapters(rows.map((row) => row.chapter))
  if (state.status === 'erro') return <LoadError />
  if (state.status === 'carregando') {
    return (
      <div className="bank-list" aria-busy="true">
        <Notice>Carregando questões…</Notice>
        {rows.slice(0, 3).map((row) => (
          <div key={row.id} className="bq bq-ghost" aria-hidden="true" />
        ))}
      </div>
    )
  }
  return (
    <div className="bank-list">
      {rows.map((row) => {
        const question = state.data.get(row.id)
        if (!question) return null
        return <BankQuestionCard key={row.id} id={row.id} question={question} chapter={CHAPTER_BY_ID[row.chapter]} attempt={attempts[row.id]} />
      })}
    </div>
  )
})

function Pagination({ page, pages, goTo }: { page: number; pages: number; goTo: (page: number) => void }) {
  if (pages <= 1) return null
  return (
    <nav className="bank-pages" aria-label="Páginas de resultados">
      <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => goTo(page - 1)}>
        <Icon name="arrowLeft" size={18} /> Anterior
      </button>
      <ol>
        {pageWindow(page, pages).map((p, i) =>
          p === 0 ? (
            <li key={`salto-${i}`} className="bank-pages-gap" aria-hidden="true">
              …
            </li>
          ) : (
            <li key={p}>
              <button type="button" className="mono" aria-current={p === page ? 'page' : undefined} aria-label={`Página ${p}`} onClick={() => goTo(p)}>
                {p}
              </button>
            </li>
          ),
        )}
      </ol>
      <p className="bank-pages-now mono">
        {page} de {pages}
      </p>
      <button type="button" className="btn btn-ghost" disabled={page >= pages} onClick={() => goTo(page + 1)}>
        Próxima <Icon name="arrowRight" size={18} />
      </button>
    </nav>
  )
}

interface ResultsProps {
  filters: Filters
  snapshot: Attempts
  attempts: Attempts
  update: Update
  goTo: (page: number) => void
  openFilters: () => void
  texts?: ReadonlyMap<string, string>
}

function Results({ filters, snapshot, attempts, update, goTo, openFilters, texts }: ResultsProps) {
  const rows = useMemo(() => applyFilters(INDEX, filters, snapshot, texts), [filters, snapshot, texts])
  const pages = pageCount(rows.length)
  const page = Math.min(filters.page, pages)
  const visible = useMemo(() => pageSlice(rows, page), [rows, page])
  const active = activeCount(filters)
  const first = (page - 1) * PAGE_SIZE + 1

  return (
    <>
      <div className="bank-toolbar">
        <p className="bank-count" role="status">
          <strong>{rows.length.toLocaleString('pt-BR')}</strong> {rows.length === 1 ? 'questão' : 'questões'}
          {rows.length > 0 && pages > 1 && (
            <span className="mono">
              {first}–{first + visible.length - 1}
            </span>
          )}
        </p>
        <button type="button" className="btn btn-ghost btn-small bank-open" onClick={openFilters} aria-controls="bank-filters">
          <Icon name="filter" size={18} /> Filtros
          {active > 0 && <span className="bank-badge mono">{active}</span>}
        </button>
      </div>
      <ActiveFilters filters={filters} update={update} />

      {rows.length === 0 ? (
        <EmptyState title="Nada com esses filtros">
          <p>Nenhuma questão do banco combina com tudo o que está marcado. Tire um filtro ou comece de novo.</p>
          <button type="button" className="btn btn-primary" onClick={() => update(EMPTY_FILTERS)}>
            Limpar filtros
          </button>
        </EmptyState>
      ) : (
        <>
          <Cards rows={visible} attempts={attempts} />
          <Pagination page={page} pages={pages} goTo={goTo} />
        </>
      )}
    </>
  )
}

/** A busca precisa do texto de todas as questões; ele só é baixado quando alguém busca. */
function SearchResults(props: ResultsProps) {
  const index = useSearchIndex()
  if (index.status === 'erro') return <LoadError />
  if (index.status === 'carregando') return <Notice>Preparando a busca…</Notice>
  return <Results {...props} texts={index.data} />
}

/* ---------- página ---------- */

export default function QuestionBankPage() {
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => parseFilters(params, KNOWN), [params])
  const attempts = useAttempts()
  const [panelOpen, setPanelOpen] = useState(false)
  const openPanel = useCallback(() => setPanelOpen(true), [])
  const closePanel = useCallback(() => setPanelOpen(false), [])
  const listRef = useRef<HTMLDivElement>(null)

  // A lista usa a situação de quando o filtro foi escolhido: quem estuda só as "não resolvidas"
  // não vê a questão sumir da tela no instante em que responde.
  const filterKey = serializeFilters({ ...filters, page: 1 }).toString()
  const [frozen, setFrozen] = useState({ key: filterKey, attempts })
  if (frozen.key !== filterKey) setFrozen({ key: filterKey, attempts })
  const snapshot = frozen.key === filterKey ? frozen.attempts : attempts

  // Os controles mostram a escolha na hora; a lista, que dá mais trabalho para montar, vem logo depois.
  const [shown, setShown] = useOptimistic(filters)
  const [, startTransition] = useTransition()
  const update: Update = (patch) => {
    const next = { ...shown, page: 1, ...patch }
    startTransition(() => {
      setShown(next)
      setParams(serializeFilters(next), { replace: patch.page === undefined, preventScrollReset: true })
    })
  }
  const goTo = (page: number) => {
    update({ page })
    listRef.current?.scrollIntoView({ block: 'start' })
  }

  const searching = filters.text.trim() !== ''
  const quickCount = searching ? null : applyFilters(INDEX, filters, snapshot).length
  const resultLabel = quickCount === null ? 'Ver resultados' : `Ver ${plural(quickCount, 'questão', 'questões')}`
  const sourceCount = SOURCES.length

  const results: ResultsProps = { filters, snapshot, attempts, update, goTo, openFilters: openPanel }

  return (
    <div className="bank-page">
      <PageHeader
        eyebrow="Banco de questões"
        title="Questões de vestibular"
        lead={`${INDEX.length} questões de ${sourceCount} vestibulares, separadas por assunto. Responda e confira o gabarito na hora.`}
      />

      <Spectrum filters={shown} attempts={attempts} update={update} />

      <div className="bank">
        <FilterPanel filters={shown} attempts={attempts} update={update} open={panelOpen} onClose={closePanel} resultLabel={resultLabel} />
        <div className="bank-main" ref={listRef}>
          {searching ? <SearchResults {...results} /> : <Results {...results} />}
        </div>
      </div>
    </div>
  )
}
