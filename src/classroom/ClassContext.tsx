import { createContext, useContext, useEffect, useRef } from 'react'
import { useAuth } from '../services/auth'
import type { Assignment, ClassroomApi, Feed, Lesson, MyClass, RosterEntry, Submission } from './types'
import { useLoad } from './hooks'

export interface ClassData {
  api: ClassroomApi
  me: string
  cls: MyClass
  isTeacher: boolean
  roster: RosterEntry[]
  students: RosterEntry[]
  assignments: Assignment[]
  submissions: Submission[]
  feed: Feed
  /** Avaliações de aula e da semana. null: o servidor ainda não tem a migração 0005. */
  lessons: Lesson[] | null
  myVotes: string[]
  reloadLessons(): Promise<void>
  reloadClass(): Promise<void>
  reloadRoster(): Promise<void>
  reloadAssignments(): Promise<void>
  reloadFeed(): Promise<void>
}

export const ClassContext = createContext<ClassData | null>(null)

export function useClass(): ClassData {
  const ctx = useContext(ClassContext)
  if (!ctx) throw new Error('useClass fora de ClassContext')
  return ctx
}

/** Busca tudo que as abas da turma usam e mantém atualizado em tempo real. */
export function useClassLoader(classId: string) {
  const { api, user } = useAuth()
  const cls = useLoad(() => api!.getClass(classId), [api, classId])
  const roster = useLoad(() => api!.roster(classId), [api, classId])
  const assignments = useLoad(
    async () => {
      const [a, s] = await Promise.all([api!.assignments(classId), api!.submissions(classId)])
      return { assignments: a, submissions: s }
    },
    [api, classId],
  )
  const feed = useLoad(() => api!.feed(classId), [api, classId])
  // Falha aqui não derruba a turma: sem a migração 0005, a aba de avaliação só avisa.
  const lastLessons = useRef<{ classId: string; value: { list: Lesson[] | null; votes: string[] } } | null>(null)
  const lessons = useLoad(async () => {
    try {
      const [list, votes] = await Promise.all([api!.lessons(classId), api!.myLessonVotes(classId)])
      const value = { list: list as Lesson[] | null, votes }
      lastLessons.current = { classId, value }
      return value
    } catch (e) {
      // Queda de internet numa recarga mantém o que já estava na tela;
      // só a falta da migração 0005 (ou nada carregado ainda) vira o aviso.
      const prev = lastLessons.current
      if (!(e instanceof Error && /0005/.test(e.message)) && prev?.classId === classId) return prev.value
      return { list: null, votes: [] as string[] }
    }
  }, [api, classId])

  // Tempo real: agrupa mudanças próximas numa só recarga.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reloadFeed = feed.reload
  const reloadAssignments = assignments.reload
  const reloadLessons = lessons.reload
  useEffect(() => {
    if (!api) return
    const unsubscribe = api.subscribe(classId, () => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        void reloadFeed()
        void reloadAssignments()
        void reloadLessons()
      }, 250)
    })
    return () => {
      if (timer.current) clearTimeout(timer.current)
      unsubscribe()
    }
  }, [api, classId, reloadFeed, reloadAssignments, reloadLessons])

  const loading = cls.loading || roster.loading || assignments.loading || feed.loading
  const error = cls.error ?? roster.error ?? assignments.error ?? feed.error
  const notFound = !cls.loading && !cls.error && cls.data === null

  const data: ClassData | null =
    api && user && cls.data && roster.data && assignments.data && feed.data && lessons.data
      ? {
          api,
          me: user.id,
          cls: cls.data,
          isTeacher: cls.data.role === 'teacher',
          roster: roster.data,
          students: roster.data.filter((r) => r.role === 'student'),
          assignments: assignments.data.assignments,
          submissions: assignments.data.submissions,
          feed: feed.data,
          lessons: lessons.data.list,
          myVotes: lessons.data.votes,
          reloadLessons: lessons.reload,
          reloadClass: cls.reload,
          reloadRoster: roster.reload,
          reloadAssignments: assignments.reload,
          reloadFeed: feed.reload,
        }
      : null

  return { data, loading: loading && !data, error, notFound }
}
