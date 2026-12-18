import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createDemoApi, DEMO_USERS } from '../classroom/demo-api'
import { createSupabaseApi } from '../classroom/supabase-api'
import type { ClassroomApi } from '../classroom/types'
import { authMessage } from './auth-messages'
import { demoMode, supabase } from './supabase'
import { claimDevice } from './device-owner'

export interface CurrentUser {
  id: string
  name: string
  email: string | null
  avatarUrl: string | null
}

export interface SignUpData {
  name: string
  email: string
  /** Só dígitos, com DDD */
  phone: string
  /** Turma escolhida; null para quem é professor */
  classId: string | null
  password: string
}

export interface SignupClass {
  id: string
  name: string
  section: string
}

export interface SignUpResult {
  /** true quando o Supabase pede confirmação por e-mail antes do primeiro acesso */
  needsConfirmation: boolean
}

interface AuthState {
  /** null enquanto verifica a sessão */
  ready: boolean
  user: CurrentUser | null
  api: ClassroomApi | null
  signIn(email: string, password: string): Promise<void>
  signUp(data: SignUpData): Promise<SignUpResult>
  /** Turmas ativas para o campo Turma do cadastro */
  signupClasses(): Promise<SignupClass[]>
  /** Troca a senha de quem está logado */
  changePassword(password: string): Promise<void>
  signOut(): Promise<void>
  /** Só no modo de demonstração: troca entre professor e alunos fictícios */
  switchDemoUser?(id: string): void
}

const AuthContext = createContext<AuthState>({
  ready: true,
  user: null,
  api: null,
  signIn: async () => {},
  signUp: async () => ({ needsConfirmation: false }),
  signupClasses: async () => [],
  changePassword: async () => {},
  signOut: async () => {},
})

const supabaseApi = supabase ? createSupabaseApi(supabase) : null

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!supabase)
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [demoUserId, setDemoUserId] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) return
    const toUser = (s: Session | null): CurrentUser | null => {
      if (!s) return null
      const meta = s.user.user_metadata ?? {}
      return {
        id: s.user.id,
        name: meta.full_name ?? meta.name ?? s.user.email?.split('@')[0] ?? 'Sem nome',
        email: s.user.email ?? null,
        avatarUrl: meta.avatar_url ?? null,
      }
    }
    // Outra conta neste aparelho: apaga o desempenho local da anterior e recarrega.
    const claim = (session: Session | null) => {
      if (session?.user && claimDevice(session.user.id)) window.location.reload()
    }
    supabase.auth.getSession().then(({ data }) => {
      claim(data.session)
      setUser(toUser(data.session))
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      claim(session)
      setUser(toUser(session))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const value = useMemo<AuthState>(() => {
    if (demoMode) {
      const demoUser = DEMO_USERS.find((u) => u.id === demoUserId) ?? null
      return {
        ready: true,
        user: demoUser && { id: demoUser.id, name: demoUser.full_name, email: demoUser.email, avatarUrl: null },
        api: demoUser ? createDemoApi(() => demoUser.id) : null,
        signIn: async (email) => {
          const found = DEMO_USERS.find((u) => u.email === email.trim().toLowerCase())
          if (!found) throw new Error('E-mail ou senha incorretos. Na demonstração, use helena@exemplo.edu.br.')
          setDemoUserId(found.id)
        },
        signUp: async (data) => {
          setDemoUserId(data.classId ? DEMO_USERS[1].id : DEMO_USERS[0].id)
          return { needsConfirmation: false }
        },
        signupClasses: async () => [{ id: 'c-demo', name: 'Química 2º ano', section: 'Técnico em Química' }],
        changePassword: async () => {},
        signOut: async () => setDemoUserId(null),
        switchDemoUser: setDemoUserId,
      }
    }
    return {
      ready,
      user,
      api: user ? supabaseApi : null,
      async signIn(email, password) {
        if (!supabase) return
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw new Error(authMessage(error.message))
      },
      async signUp({ name, email, phone, classId, password }) {
        if (!supabase) return { needsConfirmation: false }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: name.trim(), phone, class_id: classId ?? '' },
            emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}turmas`,
          },
        })
        if (error) throw new Error(authMessage(error.message))
        // Com "Confirm email" ligado, um e-mail já cadastrado volta sem erro e sem identidades.
        if (data.user && data.user.identities?.length === 0) throw new Error(authMessage('already registered'))
        return { needsConfirmation: !data.session }
      },
      async changePassword(password) {
        if (!supabase) return
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw new Error(authMessage(error.message))
      },
      async signupClasses() {
        if (!supabase) return []
        const { data, error } = await supabase.rpc('signup_classes')
        if (error) throw new Error('Não foi possível carregar as turmas. Recarregue a página.')
        return (data ?? []) as SignupClass[]
      },
      async signOut() {
        await supabase?.auth.signOut()
      },
    }
  }, [ready, user, demoUserId])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
