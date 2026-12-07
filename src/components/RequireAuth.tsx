import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Loading } from '../classroom/ui'
import { useAuth } from '../services/auth'
import { signInPath } from '../services/return-path'
import { classroomEnabled } from '../services/supabase'

/**
 * Páginas de estudo e Turmas pedem login. Sem servidor configurado (Supabase),
 * não há como entrar, então o site continua aberto.
 */
export function RequireAuth() {
  const { ready, user } = useAuth()
  const { pathname, search } = useLocation()
  if (!classroomEnabled) return <Outlet />
  if (!ready) {
    return (
      <div className="page">
        <Loading />
      </div>
    )
  }
  if (!user) return <Navigate to={signInPath(pathname + search)} replace />
  return <Outlet />
}
