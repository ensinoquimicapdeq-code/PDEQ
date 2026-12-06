import { useState, type ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { useAuth } from '../services/auth'
import { DEMO_USERS } from './demo-api'
import { copyText, relativeTime } from './hooks'

const PALETTE = ['#2443c9', '#17845a', '#6e44c9', '#b4600b', '#0f7a8a', '#b0306a']

export function Avatar({ name, url, size = 36 }: { name: string; url?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false)
  const initials = name
    .split(/\s+/)
    .filter((w) => w.length > 2 || /^[A-ZÁ-Ú]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')
  const color = PALETTE[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % PALETTE.length]
  if (url && !broken) {
    return (
      <img
        className="avatar"
        src={url}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
      />
    )
  }
  return (
    <span className="avatar" style={{ width: size, height: size, background: color, fontSize: size * 0.4 }} aria-hidden="true">
      {initials || '?'}
    </span>
  )
}

export function Time({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={new Date(iso).toLocaleString('pt-BR')}>
      {relativeTime(iso)}
    </time>
  )
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p className="error-note" role="alert">
      {children}
    </p>
  )
}

export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return (
    <p className="loading-note" aria-live="polite">
      <span className="spinner" aria-hidden="true" /> {label}
    </p>
  )
}

/** Barra do modo de demonstração: troca de usuário para testar os dois lados. */
export function DemoBar() {
  const { switchDemoUser, user } = useAuth()
  if (!switchDemoUser) return null
  return (
    <div className="demo-bar" role="region" aria-label="Modo de demonstração">
      <span className="mono">Demonstração · dados fictícios</span>
      <label>
        Ver como
        <select value={user?.id ?? ''} onChange={(e) => switchDemoUser(e.target.value)}>
          {DEMO_USERS.map((u, i) => (
            <option key={u.id} value={u.id}>
              {u.full_name} {i === 0 ? '(professora)' : '(aluno)'}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className="btn btn-ghost btn-small"
      onClick={async () => {
        await copyText(text)
        setDone(true)
        setTimeout(() => setDone(false), 1800)
      }}
    >
      <Icon name={done ? 'check' : 'clipboard'} size={16} />
      {done ? 'Copiado' : label}
    </button>
  )
}
