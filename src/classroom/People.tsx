import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { formatPhone } from '../domain/format'
import { useClass } from './ClassContext'
import type { RosterEntry } from './types'
import { Avatar, CopyButton, ErrorNote } from './ui'
import { useAction } from './hooks'

function PersonRow({ p }: { p: RosterEntry }) {
  const { api, cls, me, isTeacher, reloadRoster } = useClass()
  const { busy, error, run } = useAction()
  const [confirm, setConfirm] = useState(false)
  const isOwner = p.user_id === cls.owner_id
  const canManage = isTeacher && p.user_id !== me && !isOwner

  return (
    <li className="person">
      <Avatar name={p.full_name} url={p.avatar_url} />
      <div className="person-main">
        <p>
          <strong>{p.full_name}</strong>
          {p.user_id === me && <span className="muted"> (você)</span>}
          {isOwner && <span className="badge">Criou a turma</span>}
        </p>
        {(p.email || p.phone) && (
          <p className="muted person-email">
            {p.email}
            {p.email && p.phone && ' · '}
            {p.phone && <a href={`tel:+55${p.phone}`}>{formatPhone(p.phone)}</a>}
          </p>
        )}
      </div>
      {canManage && (
        <div className="person-actions">
          {confirm ? (
            <span className="confirm-inline">
              Remover da turma?
              <button
                type="button"
                className="btn btn-danger btn-small"
                disabled={busy}
                onClick={() => run(async () => {
                  await api.removeMember(cls.id, p.user_id)
                  await reloadRoster()
                })}
              >
                Remover
              </button>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirm(false)}>
                Não
              </button>
            </span>
          ) : (
            <>
              <button
                type="button"
                className="btn-text"
                disabled={busy}
                onClick={() => run(async () => {
                  await api.setRole(cls.id, p.user_id, p.role === 'teacher' ? 'student' : 'teacher')
                  await reloadRoster()
                })}
              >
                {p.role === 'teacher' ? 'Tornar estudante' : 'Tornar professor'}
              </button>
              <button type="button" className="btn-text btn-text-danger" onClick={() => setConfirm(true)}>
                Remover
              </button>
            </>
          )}
        </div>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </li>
  )
}

function ClassSettings() {
  const { api, cls, reloadClass } = useClass()
  const navigate = useNavigate()
  const [name, setName] = useState(cls.name)
  const [section, setSection] = useState(cls.section)
  const [description, setDescription] = useState(cls.description)
  const [confirmDelete, setConfirmDelete] = useState('')
  const save = useAction()
  const danger = useAction()

  const dirty = name !== cls.name || section !== cls.section || description !== cls.description

  return (
    <section className="block settings">
      <h2 className="block-title">
        <Icon name="gear" size={20} /> Configurações da turma
      </h2>

      <div className="settings-grid">
        <form
          className="settings-card"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await save.run(() => api.updateClass(cls.id, { name: name.trim(), section: section.trim(), description: description.trim() })))
              await reloadClass()
          }}
        >
          <label className="field">
            <span>Nome</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </label>
          <label className="field">
            <span>Curso, série e turma</span>
            <input value={section} onChange={(e) => setSection(e.target.value)} maxLength={80} />
          </label>
          <label className="field">
            <span>Descrição</span>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={2} />
          </label>
          {save.error && <ErrorNote>{save.error}</ErrorNote>}
          <button type="submit" className="btn btn-primary btn-small" disabled={!dirty || save.busy || !name.trim()}>
            Salvar alterações
          </button>
        </form>

        <div className="settings-card">
          <label className="switch">
            <input
              type="checkbox"
              checked={cls.students_can_post}
              onChange={(e) => save.run(async () => {
                await api.updateClass(cls.id, { students_can_post: e.target.checked })
                await reloadClass()
              })}
            />
            <span>Estudantes podem publicar no mural</span>
          </label>
          <p className="field-help">Desligado, eles ainda comentam e reagem às publicações.</p>

          <div className="settings-code">
            <p>
              Código de entrada: <strong className="mono">{cls.code}</strong>
            </p>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              disabled={save.busy}
              onClick={() => save.run(async () => {
                await api.regenerateCode(cls.id)
                await reloadClass()
              })}
            >
              <Icon name="refresh" size={16} /> Gerar novo código
            </button>
            <p className="field-help">O código antigo deixa de funcionar. Quem já entrou continua na turma.</p>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => save.run(async () => {
              await api.updateClass(cls.id, { archived: !cls.archived })
              await reloadClass()
            })}
          >
            {cls.archived ? 'Reabrir turma' : 'Arquivar turma'}
          </button>
          <p className="field-help">Arquivada, a turma sai da lista principal, mas tudo continua guardado.</p>
        </div>

        <div className="settings-card settings-danger">
          <p>
            <strong>Apagar turma</strong>
          </p>
          <p className="field-help">
            Apaga mural, atividades, entregas e materiais. Não dá para desfazer. Digite o nome da turma para confirmar.
          </p>
          <input value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} aria-label="Nome da turma para confirmar" placeholder={cls.name} />
          {danger.error && <ErrorNote>{danger.error}</ErrorNote>}
          <button
            type="button"
            className="btn btn-danger btn-small"
            disabled={confirmDelete !== cls.name || danger.busy}
            onClick={async () => {
              if (await danger.run(() => api.deleteClass(cls.id))) navigate('/turmas')
            }}
          >
            <Icon name="trash" size={16} /> Apagar turma para sempre
          </button>
        </div>
      </div>
    </section>
  )
}

function LeaveClass() {
  const { api, cls, me } = useClass()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState(false)
  const { busy, error, run } = useAction()
  return (
    <div className="leave">
      {confirm ? (
        <span className="confirm-inline">
          Sair da turma? Suas entregas continuam com o professor.
          <button
            type="button"
            className="btn btn-danger btn-small"
            disabled={busy}
            onClick={async () => {
              if (await run(() => api.removeMember(cls.id, me))) navigate('/turmas')
            }}
          >
            Sair
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirm(false)}>
            Ficar
          </button>
        </span>
      ) : (
        <button type="button" className="btn-text btn-text-danger" onClick={() => setConfirm(true)}>
          <Icon name="logout" size={16} /> Sair da turma
        </button>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  )
}

export function PeopleTab() {
  const { roster, cls, isTeacher, me } = useClass()
  const teachers = roster.filter((r) => r.role === 'teacher')
  const students = roster.filter((r) => r.role === 'student')
  const invite = `${window.location.origin}${import.meta.env.BASE_URL}turmas`

  return (
    <div className="tab-panel">
      {isTeacher && (
        <div className="invite">
          <div>
            <p className="mono side-label">Convide os estudantes</p>
            <p>
              Eles entram em <span className="mono">{invite.replace(/^https?:\/\//, '')}</span> com o código{' '}
              <strong className="mono invite-code">{cls.code}</strong>
            </p>
          </div>
          <CopyButton text={`Entre na turma ${cls.name} do PDEQ: ${invite} · código ${cls.code}`} label="Copiar convite" />
        </div>
      )}

      <section className="block">
        <h2 className="block-title">Professores</h2>
        <ul className="people-list">
          {teachers.map((p) => (
            <PersonRow key={p.user_id} p={p} />
          ))}
        </ul>
      </section>
      <section className="block">
        <h2 className="block-title">
          Estudantes <span className="mono muted">{students.length}</span>
        </h2>
        {students.length === 0 ? (
          <p className="muted">Ninguém entrou ainda. Compartilhe o código da turma.</p>
        ) : (
          <ul className="people-list">
            {students.map((p) => (
              <PersonRow key={p.user_id} p={p} />
            ))}
          </ul>
        )}
      </section>

      {isTeacher && cls.owner_id === me && <ClassSettings />}
      {cls.owner_id !== me && <LeaveClass />}
    </div>
  )
}
