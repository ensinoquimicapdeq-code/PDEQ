import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createDemoApi, DEMO_USERS } from '../classroom/demo-api'
import { createSupabaseApi } from '../classroom/supabase-api'
import type { ClassroomApi } from '../classroom/types'
import { demoMode, supabase } from './supabase'

export interface CurrentUser {
  id: string
  name: string
  email: string | null
  avatarUrl: string | null
}

interface AuthState {
  /** null enquanto verifica a sessão */
  ready: boolean
  user: CurrentUser | null
  api: ClassroomApi | null
  signIn(): Promise<void>
  signOut(): Promise<void>
  /** Só no modo de demonstração: troca entre professor e alunos fictícios */
  switchDemoUser?(id: string): void
}

const AuthContext = createContext<AuthState>({
  ready: true,
  user: null,
  api: null,
  signIn: async () => {},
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
    supabase.auth.getSession().then(({ data }) => {
      setUser(toUser(data.session))
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(toUser(session)))
    return () => data.subscription.unsubscribe()
  }, [])

  const value = useMemo<AuthState>(() => {
    if (demoMode) {
      const demoUser = DEMO_USERS.find((u) => u.id === demoUserId) ?? null
      return {
        ready: true,
        user: demoUser && { id: demoUser.id, name: demoUser.full_name, email: demoUser.email, avatarUrl: null },
        api: demoUser ? createDemoApi(() => demoUser.id) : null,
        signIn: async () => setDemoUserId(DEMO_USERS[0].id),
        signOut: async () => setDemoUserId(null),
        switchDemoUser: setDemoUserId,
      }
    }
    return {
      ready,
      user,
      api: user ? supabaseApi : null,
      async signIn() {
        if (!supabase) return
        const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}turmas`
        const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
        if (error) throw new Error('Não foi possível abrir o login do Google. Tente de novo.')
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
