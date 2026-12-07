import { useState, type FormEvent } from 'react'
import { PageHeader } from '../components/ui'
import { ErrorNote } from '../classroom/ui'
import { useAction } from '../classroom/hooks'
import { useAuth } from '../services/auth'

export default function AccountPage() {
  const { user, changePassword } = useAuth()
  const { busy, error, run, setError } = useAction()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [done, setDone] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setDone(false)
    if (password.length < 8) return setError('A senha precisa ter pelo menos 8 caracteres.')
    if (!/[A-Za-zÀ-ú]/.test(password) || !/\d/.test(password)) return setError('Misture letras e números.')
    if (confirm !== password) return setError('As senhas não são iguais.')
    void run(async () => {
      await changePassword(password)
      setPassword('')
      setConfirm('')
      setDone(true)
    })
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Minha conta" title={user?.name ?? 'Minha conta'} lead={user?.email ?? undefined} />
      <form className="inline-form account-form" onSubmit={submit}>
        <p className="form-title">Trocar senha</p>
        <label className="field">
          <span>Nova senha</span>
          <input
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        <label className="field">
          <span>Confirmar a nova senha</span>
          <input
            type={show ? 'text' : 'password'}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        <p className="field-help">Pelo menos 8 caracteres, com letras e números.</p>
        <label className="check">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Mostrar senhas
        </label>
        {error && <ErrorNote>{error}</ErrorNote>}
        {done && (
          <p className="ok-note" role="status">
            Senha trocada. Use a nova senha no próximo acesso.
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Trocando…' : 'Trocar senha'}
        </button>
      </form>
    </div>
  )
}
