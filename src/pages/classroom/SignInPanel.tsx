import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { ErrorNote } from '../../classroom/ui'
import { useAction } from '../../classroom/hooks'
import { formatPhone, phoneDigits, validPhone } from '../../domain/format'
import { useAuth, type SignupClass } from '../../services/auth'

type Tab = 'entrar' | 'criar'

/** Valores especiais do campo Turma, além das turmas cadastradas */
const TEACHER = 'professor'
const LATER = 'depois'

const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())

interface FieldProps {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}

function Field({
  label,
  error,
  help,
  children,
}: {
  label: string
  error?: string
  help?: ReactNode
  children: (props: FieldProps) => ReactNode
}) {
  const id = useId()
  const note = error ? `${id}-erro` : help ? `${id}-ajuda` : undefined
  return (
    <div className={`field${error ? ' field-invalid' : ''}`}>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {children({ id, 'aria-describedby': note, 'aria-invalid': error ? true : undefined })}
      {error ? (
        <p className="field-error" id={note}>
          {error}
        </p>
      ) : (
        help && (
          <p className="field-help" id={note}>
            {help}
          </p>
        )
      )}
    </div>
  )
}

function SignInForm({ onCreate }: { onCreate(): void }) {
  const { signIn } = useAuth()
  const { busy, error, run } = useAction()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void run(() => signIn(email, password))
  }

  return (
    <form className="signin-form" onSubmit={submit}>
      <Field label="E-mail">
        {(f) => (
          <input
            {...f}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            inputMode="email"
            required
          />
        )}
      </Field>
      <Field label="Senha">
        {(f) => (
          <input
            {...f}
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        )}
      </Field>
      <label className="check signin-show">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
        Mostrar senha
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="submit" className="btn btn-primary btn-large signin-submit" disabled={busy}>
        {busy ? 'Entrando…' : 'Entrar'}
      </button>
      <p className="signin-switch">
        Ainda não tem conta?{' '}
        <button type="button" className="btn-text" onClick={onCreate}>
          Criar conta
        </button>
      </p>
    </form>
  )
}

interface SignUpErrors {
  name?: string
  email?: string
  turma?: string
  phone?: string
  password?: string
  confirm?: string
}

function SignUpForm({ onSignIn }: { onSignIn(): void }) {
  const { signUp, signupClasses } = useAuth()
  const { busy, error, run } = useAction()
  const [classes, setClasses] = useState<SignupClass[] | null>(null)
  const [classesError, setClassesError] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [turma, setTurma] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [errors, setErrors] = useState<SignUpErrors>({})
  const [sentTo, setSentTo] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    signupClasses().then(
      (list) => alive && setClasses(list),
      () => alive && setClassesError(true),
    )
    return () => {
      alive = false
    }
  }, [signupClasses])

  const check = (): SignUpErrors => {
    const out: SignUpErrors = {}
    if (name.trim().split(/\s+/).length < 2) out.name = 'Escreva nome e sobrenome.'
    if (!validEmail(email)) out.email = 'Confira o e-mail: ele precisa ter @ e domínio, como nome@gmail.com.'
    if (!turma) out.turma = 'Escolha sua turma.'
    if (!validPhone(phoneDigits(phone))) out.phone = 'Use DDD e número, como (98) 98888-7777.'
    if (password.length < 8) out.password = 'A senha precisa ter pelo menos 8 caracteres.'
    else if (!/[A-Za-zÀ-ú]/.test(password) || !/\d/.test(password)) out.password = 'Misture letras e números.'
    if (confirm !== password) out.confirm = 'As senhas não são iguais.'
    return out
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const found = check()
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
      return
    }
    void run(async () => {
      const result = await signUp({
        name: name.trim().replace(/\s+/g, ' '),
        email: email.trim().toLowerCase(),
        phone: phoneDigits(phone),
        classId: turma === TEACHER || turma === LATER ? null : turma,
        password,
      })
      if (result.needsConfirmation) setSentTo(email.trim().toLowerCase())
    })
  }

  // Corrige o erro do campo assim que a pessoa mexe nele.
  const clear = (key: keyof SignUpErrors) => errors[key] && setErrors((prev) => ({ ...prev, [key]: undefined }))

  if (sentTo) {
    return (
      <div className="signin-done" role="status">
        <p className="signin-done-title">Falta confirmar o e-mail</p>
        <p>
          Enviamos um link para <strong>{sentTo}</strong>. Abra o e-mail, toque no link e a conta fica ativa. Se não
          chegar em alguns minutos, olhe a caixa de spam.
        </p>
        <button type="button" className="btn btn-primary" onClick={onSignIn}>
          Já confirmei, quero entrar
        </button>
      </div>
    )
  }

  const pass = show ? 'text' : 'password'
  return (
    <form className="signin-form" onSubmit={submit} noValidate>
      <Field label="Nome completo" error={errors.name}>
        {(f) => (
          <input
            {...f}
            name="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              clear('name')
            }}
            autoComplete="name"
            autoCapitalize="words"
            maxLength={120}
          />
        )}
      </Field>
      <Field label="E-mail" error={errors.email}>
        {(f) => (
          <input
            {...f}
            name="email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              clear('email')
            }}
            autoComplete="email"
            inputMode="email"
          />
        )}
      </Field>
      <Field
        label="Turma"
        error={errors.turma ?? (classesError ? 'Não foi possível carregar as turmas. Recarregue a página.' : undefined)}
        help={
          turma === LATER
            ? 'Depois de entrar, use “Entrar com código” com o código que o professor passar.'
            : turma === TEACHER
              ? 'Depois de entrar, use “Criar turma”. Ela passa a aparecer nesta lista para os estudantes.'
              : undefined
        }
      >
        {(f) => (
          <select
            {...f}
            name="turma"
            value={turma}
            onChange={(e) => {
              setTurma(e.target.value)
              clear('turma')
            }}
            disabled={!classes && !classesError}
          >
            <option value="" disabled>
              {classes || classesError ? 'Escolha sua turma' : 'Carregando turmas…'}
            </option>
            {classes && classes.length > 0 && (
              <optgroup label="Turmas abertas">
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.section ? `${c.name} · ${c.section}` : c.name}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Outras opções">
              <option value={LATER}>Minha turma não está na lista</option>
              <option value={TEACHER}>Sou professor(a)</option>
            </optgroup>
          </select>
        )}
      </Field>
      <Field label="Telefone (WhatsApp)" error={errors.phone}>
        {(f) => (
          <input
            {...f}
            name="phone"
            type="tel"
            value={phone}
            onChange={(e) => {
              setPhone(formatPhone(e.target.value))
              clear('phone')
            }}
            placeholder="(98) 98888-7777"
            autoComplete="tel-national"
            inputMode="tel"
          />
        )}
      </Field>
      <div className="signin-pair">
        <Field label="Senha" error={errors.password} help="Pelo menos 8 caracteres, com letras e números.">
          {(f) => (
            <input
              {...f}
              name="password"
              type={pass}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                clear('password')
              }}
              autoComplete="new-password"
            />
          )}
        </Field>
        <Field label="Confirmar a senha" error={errors.confirm}>
          {(f) => (
            <input
              {...f}
              name="confirm"
              type={pass}
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value)
                clear('confirm')
              }}
              autoComplete="new-password"
            />
          )}
        </Field>
      </div>
      <label className="check signin-show">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
        Mostrar senhas
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="submit" className="btn btn-primary btn-large signin-submit" disabled={busy}>
        {busy ? 'Criando conta…' : 'Criar conta'}
      </button>
      <p className="signin-switch">
        Já tem conta?{' '}
        <button type="button" className="btn-text" onClick={onSignIn}>
          Entrar
        </button>
      </p>
    </form>
  )
}

export function SignInPanel() {
  const [tab, setTab] = useState<Tab>('entrar')
  const id = useId()
  return (
    <div className="page">
      <div className="signin">
        <div className="signin-copy">
          <p className="eyebrow">Acesso · PDEQ</p>
          <h1>Sua Química do curso técnico, num lugar só.</h1>
          <ul className="signin-list">
            <li>Conteúdos por tema, com exercícios comentados</li>
            <li>Mais de 900 questões de vestibular e simulados com tempo</li>
            <li>Simulações para mexer nos números e ver a química</li>
            <li>Mural da turma, atividades com prazo e seu desempenho</li>
          </ul>
        </div>
        <div className="signin-card">
          <div className="segmented signin-tabs" role="tablist" aria-label="Acesso">
            {(['entrar', 'criar'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                id={`${id}-${t}`}
                aria-selected={tab === t}
                aria-controls={`${id}-painel`}
                onClick={() => setTab(t)}
              >
                {t === 'entrar' ? 'Entrar' : 'Criar conta'}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`${id}-painel`} aria-labelledby={`${id}-${tab}`}>
            {tab === 'entrar' ? (
              <SignInForm onCreate={() => setTab('criar')} />
            ) : (
              <SignUpForm onSignIn={() => setTab('entrar')} />
            )}
          </div>
          <p className="signin-privacy">
            A plataforma guarda seu nome, e-mail, telefone e turma, além das suas publicações e entregas. Só
            participantes das suas turmas veem seu nome; e-mail, telefone e notas, só os professores. A senha fica
            protegida pelo servidor e ninguém consegue vê-la.
          </p>
        </div>
      </div>
    </div>
  )
}
