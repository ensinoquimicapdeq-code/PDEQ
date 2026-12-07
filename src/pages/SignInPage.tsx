import { Navigate, useSearchParams } from 'react-router-dom'
import { Loading } from '../classroom/ui'
import { useAuth } from '../services/auth'
import { safeReturn } from '../services/return-path'
import { classroomEnabled } from '../services/supabase'
import { SignInPanel } from './classroom/SignInPanel'

export default function SignInPage() {
  const { ready, user } = useAuth()
  const [params] = useSearchParams()
  const target = safeReturn(params.get('volta'))
  // Sem servidor não existe login: segue direto para a página pedida.
  if (!classroomEnabled) return <Navigate to={target} replace />
  if (!ready) {
    return (
      <div className="page">
        <Loading />
      </div>
    )
  }
  if (user) return <Navigate to={target} replace />
  return <SignInPanel />
}
