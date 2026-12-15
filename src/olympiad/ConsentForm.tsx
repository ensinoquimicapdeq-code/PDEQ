import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Loading } from '../classroom/ui'
import { ErrorNote } from '../classroom/ui'
import { useAction } from '../classroom/hooks'
import { useAuth } from '../services/auth'
import { classroomEnabled } from '../services/supabase'
import { SignInPanel } from '../pages/classroom/SignInPanel'

/** Só mostra a página com o servidor ligado e a pessoa logada. */
export function RequireClassroom({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  if (!classroomEnabled) {
    return (
      <div className="page">
        <p className="empty-title">As olimpíadas precisam do servidor das Turmas, que ainda não está ligado.</p>
      </div>
    )
  }
  if (!ready) return <div className="page"><Loading /></div>
  if (!user) return <SignInPanel />
  return <>{children}</>
}

/** Aceite do termo de uso, com o consentimento do responsável para menores. */
export function ConsentForm({ onDone }: { onDone: () => void }) {
  const { api } = useAuth()
  const [age, setAge] = useState<'adult' | 'minor' | null>(null)
  const [guardian, setGuardian] = useState('')
  const [guardianOk, setGuardianOk] = useState(false)
  const [read, setRead] = useState(false)
  const [show, setShow] = useState(false)
  const { busy, error, run } = useAction()
  const minor = age === 'minor'
  const ready = age !== null && read && (!minor || (guardianOk && /\S+\s+\S+/.test(guardian.trim())))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!ready) return
    if (await run(() => api!.acceptTerms(minor, guardian.trim(), show))) onDone()
  }

  return (
    <form className="consent" onSubmit={submit}>
      <div className="consent-head">
        <p className="eyebrow">Antes de participar</p>
        <h2>Termo de uso das olimpíadas</h2>
        <p>
          Nas olimpíadas, seus pontos, acertos e dias seguidos jogando ficam guardados no PDEQ. Só aparecem para outras turmas{' '}
          <strong>se você quiser</strong>, com o seu primeiro nome, um sobrenome e a turma. Leia o{' '}
          <Link to="/termos" target="_blank">
            termo completo
          </Link>
          .
        </p>
      </div>

      <fieldset className="field">
        <legend>Sua idade</legend>
        <div className="segmented" role="radiogroup" aria-label="Sua idade">
          <button type="button" role="radio" aria-checked={age === 'adult'} onClick={() => setAge('adult')}>
            Tenho 18 anos ou mais
          </button>
          <button type="button" role="radio" aria-checked={minor} onClick={() => setAge('minor')}>
            Tenho menos de 18
          </button>
        </div>
      </fieldset>

      {minor && (
        <div className="consent-guardian">
          <label className="field">
            <span>Nome completo do pai, mãe ou responsável</span>
            <input value={guardian} onChange={(e) => setGuardian(e.target.value)} maxLength={120} autoComplete="off" />
          </label>
          <label className="check">
            <input type="checkbox" checked={guardianOk} onChange={(e) => setGuardianOk(e.target.checked)} />
            <span>Meu responsável leu o termo de uso e concorda com a minha participação.</span>
          </label>
        </div>
      )}

      <label className="check">
        <input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} />
        <span>Li e aceito o termo de uso.</span>
      </label>
      <label className="check">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
        <span>
          Quero aparecer no ranking e no mural das outras turmas. <span className="muted">(Dá para mudar depois. Seu professor sempre vê.)</span>
        </span>
      </label>

      {error && <ErrorNote>{error}</ErrorNote>}
      <div>
        <button type="submit" className="btn btn-primary" disabled={!ready || busy}>
          {busy ? 'Salvando…' : 'Aceitar e participar'}
        </button>
      </div>
      <p className="consent-note muted">O aceite fica registrado com data e hora.</p>
    </form>
  )
}
