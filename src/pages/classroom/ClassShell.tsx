import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/ui'
import { ClassContext, useClassLoader } from '../../classroom/ClassContext'
import { ErrorNote, Loading } from '../../classroom/ui'
import { useAuth } from '../../services/auth'
import { classroomEnabled } from '../../services/supabase'
import { SignInPanel } from './SignInPanel'

/** Garante login e carrega a turma da URL antes de mostrar a página. */
export function ClassShell({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  if (!classroomEnabled) {
    return (
      <div className="page">
        <PageHeader eyebrow="Turmas" title="Turmas ainda não ativadas" />
        <Link to="/turmas" className="btn btn-ghost">
          Voltar
        </Link>
      </div>
    )
  }
  if (!ready) return <div className="page"><Loading /></div>
  if (!user) return <SignInPanel />
  return <Loaded>{children}</Loaded>
}

function Loaded({ children }: { children: ReactNode }) {
  const { classId = '' } = useParams()
  const { data, loading, error, notFound } = useClassLoader(classId)

  if (notFound) {
    return (
      <div className="page">
        <PageHeader eyebrow="Turmas" title="Turma não encontrada" lead="Ela pode ter sido apagada, ou você não participa dela." />
        <Link to="/turmas" className="btn btn-primary">
          Ver suas turmas
        </Link>
      </div>
    )
  }
  if (!data) {
    return (
      <div className="page">
        {loading && <Loading label="Abrindo a turma…" />}
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    )
  }
  return <ClassContext.Provider value={data}>{children}</ClassContext.Provider>
}
