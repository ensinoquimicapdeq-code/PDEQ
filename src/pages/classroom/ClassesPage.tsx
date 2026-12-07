import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/ui'
import { ErrorNote, Loading } from '../../classroom/ui'
import { useAction, useLoad } from '../../classroom/hooks'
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
  const { api, user, signOut } = useAuth()
  const navigate = useNavigate()
  const { data: classes, error, loading } = useLoad(() => api!.myClasses(), [api])
  const [panel, setPanel] = useState<'join' | 'create' | null>(null)

  const active = classes?.filter((c) => !c.archived) ?? []
  const archived = classes?.filter((c) => c.archived) ?? []

  return (
    <div className="page">
      <PageHeader
        eyebrow={`Turmas · ${user!.name}`}
        title="Suas turmas"
        lead="Mural com avisos e dúvidas, atividades com correção automática, materiais da disciplina e o acompanhamento de cada estudante."
      >
        <div className="practice-actions header-actions">
          <button type="button" className="btn btn-primary" aria-expanded={panel === 'join'} onClick={() => setPanel(panel === 'join' ? null : 'join')}>
            <Icon name="key" size={18} /> Entrar com código
          </button>
          <button type="button" className="btn btn-ghost" aria-expanded={panel === 'create'} onClick={() => setPanel(panel === 'create' ? null : 'create')}>
            <Icon name="plus" size={18} /> Criar turma
          </button>
          <Link to="/conta" className="btn-text">
            <Icon name="key" size={16} /> Trocar senha
          </Link>
          <button type="button" className="btn-text" onClick={() => void signOut()}>
            <Icon name="logout" size={16} /> Sair da conta
          </button>
        </div>
      </PageHeader>

      {panel === 'join' && <JoinForm onDone={(id) => navigate(`/turmas/${id}`)} onCancel={() => setPanel(null)} />}
      {panel === 'create' && <CreateForm onDone={(id) => navigate(`/turmas/${id}`)} onCancel={() => setPanel(null)} />}

      {loading && <Loading label="Carregando suas turmas…" />}
      {error && <ErrorNote>{error}</ErrorNote>}

      {classes && classes.length === 0 && !panel && (
        <div className="empty">
          <p className="empty-title">Você ainda não está em nenhuma turma.</p>
          <div className="empty-body">
            <p>Estudante: peça o código da turma ao professor e use "Entrar com código".</p>
            <p>Professor: use "Criar turma" e compartilhe o código com os estudantes.</p>
          </div>
        </div>
      )}

      {active.length > 0 && (
        <div className="class-grid">
          {active.map((c) => (
            <Link key={c.id} to={`/turmas/${c.id}`} className="class-card">
              <span className="class-card-role mono">{c.role === 'teacher' ? 'Você é professor' : 'Você é estudante'}</span>
              <span className="class-card-name">{c.name}</span>
              {c.section && <span className="class-card-section">{c.section}</span>}
              <span className="class-card-go">
                Abrir turma <Icon name="arrowRight" size={16} />
              </span>
            </Link>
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
