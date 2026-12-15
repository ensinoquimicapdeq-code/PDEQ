import { useState, type CSSProperties, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon, type IconName } from '../../components/Icon'
import { PageHeader } from '../../components/ui'
import { ErrorNote, Loading } from '../../classroom/ui'
import { useAction, useLoad } from '../../classroom/hooks'
import { classColor } from '../../classroom/theme'
import type { MyClass } from '../../classroom/types'
import { useAuth } from '../../services/auth'
import { classroomEnabled } from '../../services/supabase'
import { SignInPanel } from './SignInPanel'

export default function ClassesPage() {
  const { user, ready } = useAuth()
  if (!classroomEnabled) return <NotConfigured />
  if (!ready) return <div className="page"><Loading /></div>
  if (!user) return <SignInPanel />
  return <MyClasses />
}

function MyClasses() {
  const { api, user } = useAuth()
  const navigate = useNavigate()
  const { data: classes, error, loading } = useLoad(() => api!.myClasses(), [api])
  const [panel, setPanel] = useState<'join' | 'create' | null>(null)

  const active = classes?.filter((c) => !c.archived) ?? []
  const archived = classes?.filter((c) => c.archived) ?? []
  const toggle = (p: 'join' | 'create') => setPanel(panel === p ? null : p)

  return (
    <div className="page">
      <div className="classes-top">
        <div>
          <p className="eyebrow">{user!.name}</p>
          <h1 className="classes-title">Turmas</h1>
        </div>
        <div className="classes-actions">
          <button type="button" className="btn btn-primary" aria-expanded={panel === 'join'} onClick={() => toggle('join')}>
            <Icon name="key" size={18} /> Entrar com código
          </button>
          <button type="button" className="btn btn-ghost" aria-expanded={panel === 'create'} onClick={() => toggle('create')}>
            <Icon name="plus" size={18} /> Criar turma
          </button>
          <Link to="/olimpiadas" className="btn btn-ghost">
            <Icon name="trophy" size={18} /> Olimpíadas
          </Link>
          <Link to="/campanhas" className="btn btn-ghost">
            <Icon name="calendar" size={18} /> Campanhas
          </Link>
          <Link to="/professores" className="btn-text">
            Guia do professor
          </Link>
        </div>
      </div>

      {panel === 'join' && <JoinForm onDone={(id) => navigate(`/turmas/${id}`)} onCancel={() => setPanel(null)} />}
      {panel === 'create' && <CreateForm onDone={(id) => navigate(`/turmas/${id}`)} onCancel={() => setPanel(null)} />}

      {loading && <Loading label="Carregando suas turmas…" />}
      {error && <ErrorNote>{error}</ErrorNote>}

      {classes && classes.length === 0 && !panel && (
        <div className="empty">
          <p className="empty-title">Nenhuma turma por aqui ainda.</p>
          <div className="empty-body">
            <p>Peça o código ao professor ou crie a sua turma.</p>
          </div>
        </div>
      )}

      {active.length > 0 && (
        <div className="class-grid">
          {active.map((c) => (
            <ClassCard key={c.id} c={c} />
          ))}
        </div>
      )}

      {archived.length > 0 && (
        <section className="block">
          <h2 className="block-title">Arquivadas</h2>
          <ul className="archived-list">
            {archived.map((c) => (
              <li key={c.id}>
                <Link to={`/turmas/${c.id}`}>{c.name}</Link> <span className="muted">{c.section}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function ClassCard({ c }: { c: MyClass }) {
  const teacher = c.role === 'teacher'
  const base = `/turmas/${c.id}`
  const shortcuts: Array<{ aba: string; label: string; icon: IconName }> = [
    { aba: 'atividades', label: 'Atividades', icon: 'clipboard' },
    { aba: 'materiais', label: 'Materiais', icon: 'book' },
    { aba: 'pessoas', label: 'Pessoas', icon: 'users' },
    ...(teacher ? [{ aba: 'painel', label: 'Painel', icon: 'chart' as IconName }] : []),
  ]
  return (
    <article className="class-card" style={{ '--class-color': classColor(c.id) } as CSSProperties}>
      <div className="class-card-banner">
        <h2 className="class-card-name">
          <Link to={base} className="class-card-link">
            {c.name}
          </Link>
        </h2>
        {c.section && <p className="class-card-section">{c.section}</p>}
      </div>
      <div className="class-card-body">
        <span className="class-card-role">{teacher ? 'Você é professor(a)' : 'Você é estudante'}</span>
        {teacher && (
          <span className="class-card-code">
            Código <span className="mono">{c.code}</span>
          </span>
        )}
      </div>
      <nav className="class-card-foot" aria-label={`Atalhos de ${c.name}`}>
        {shortcuts.map((s) => (
          <Link key={s.aba} to={`${base}?aba=${s.aba}`} className="class-card-shortcut" title={s.label} aria-label={`${s.label} de ${c.name}`}>
            <Icon name={s.icon} size={20} />
          </Link>
        ))}
      </nav>
    </article>
  )
}

function JoinForm({ onDone, onCancel }: { onDone: (id: string) => void; onCancel: () => void }) {
  const { api } = useAuth()
  const [code, setCode] = useState('')
  const { busy, error, run } = useAction()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    let id = ''
    if (await run(async () => (id = await api!.joinClass(code)))) onDone(id)
  }

  return (
    <form className="inline-form" onSubmit={submit}>
      <label className="field">
        <span>Código da turma</span>
        <input
          className="mono code-input"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="ex.: mol2026"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={12}
          required
          autoFocus
        />
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="practice-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || code.trim().length < 4}>
          {busy ? 'Entrando…' : 'Entrar na turma'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

function CreateForm({ onDone, onCancel }: { onDone: (id: string) => void; onCancel: () => void }) {
  const { api } = useAuth()
  const [name, setName] = useState('')
  const [section, setSection] = useState('')
  const [description, setDescription] = useState('')
  const { busy, error, run } = useAction()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    let id = ''
    if (await run(async () => (id = (await api!.createClass(name.trim(), section.trim(), description.trim())).id))) onDone(id)
  }

  return (
    <form className="inline-form" onSubmit={submit}>
      <label className="field">
        <span>Nome da turma</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="ex.: Química II" maxLength={80} required autoFocus />
      </label>
      <label className="field">
        <span>Curso, série e turma (opcional)</span>
        <input value={section} onChange={(e) => setSection(e.target.value)} placeholder="ex.: Técnico em Química · 2º ano · A" maxLength={80} />
      </label>
      <label className="field">
        <span>Descrição (opcional)</span>
        <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="practice-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>
          {busy ? 'Criando…' : 'Criar turma'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

function NotConfigured() {
  return (
    <div className="page">
      <PageHeader eyebrow="Turmas" title="Turmas ainda não ativadas" />
      <div className="empty">
        <p className="empty-title">Falta ligar o servidor.</p>
        <div className="empty-body">
          <p>
            As turmas precisam de um banco de dados online para guardar contas, mural e atividades. Quem administra o
            site deve seguir o guia <span className="mono">docs/SUPABASE.md</span> do repositório.
          </p>
          <p>Enquanto isso, todo o resto da plataforma funciona normalmente.</p>
          <Link to="/conteudos" className="btn btn-primary">
            Estudar os conteúdos
          </Link>
        </div>
      </div>
    </div>
  )
}
