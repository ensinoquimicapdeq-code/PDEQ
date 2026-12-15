/**
 * Implementação de demonstração, em memória, só para desenvolvimento e testes
 * (ative com VITE_PDEQ_DEMO=1 em `npm run dev`). Imita as regras do banco de
 * forma simplificada; a fonte da verdade continua sendo supabase/migrations.
 */
import { QUESTION_BY_ID, questionsOf } from '../content'
import type {
  Assignment,
  ClassroomApi,
  ClassRoom,
  Comment,
  Lesson,
  LessonResults,
  Person,
  Post,
  PostReaction,
  Ratings,
  Role,
  Submission,
  TeacherNotes,
} from './types'
import { isoDate, weekStart } from './lessons'

export const DEMO_USERS = [
  { id: 'u-prof', full_name: 'Prof.ª Helena Duarte', email: 'helena@exemplo.edu.br' },
  { id: 'u-ana', full_name: 'Ana Beatriz Lima', email: 'ana@exemplo.com' },
  { id: 'u-bruno', full_name: 'Bruno Sousa', email: 'bruno@exemplo.com' },
  { id: 'u-carla', full_name: 'Carla Mendes', email: 'carla@exemplo.com' },
  { id: 'u-davi', full_name: 'Davi Rocha', email: 'davi@exemplo.com' },
]

const person = (id: string): Person => {
  const u = DEMO_USERS.find((x) => x.id === id)!
  return { id: u.id, full_name: u.full_name, avatar_url: null }
}

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()
const ahead = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString()
let seq = 100
const newId = (p: string) => `${p}-${++seq}`

interface Store {
  classes: ClassRoom[]
  members: Array<{ class_id: string; user_id: string; role: Role; joined_at: string }>
  posts: Array<Omit<Post, 'author'> & { author_id: string }>
  comments: Array<Omit<Comment, 'author'> & { author_id: string }>
  reactions: PostReaction[]
  assignments: Assignment[]
  keys: Record<string, Record<string, number>>
  submissions: Submission[]
  lessons: Lesson[]
  /** Quem votou, separado do que respondeu, como no banco */
  votes: Array<{ lesson_id: string; student_id: string }>
  feedback: Array<{ lesson_id: string; ratings: Ratings; comment: string }>
  notes: Record<string, TeacherNotes>
}

function seed(): Store {
  const cid = 'c-quimica2'
  const stq = questionsOf('estequiometria').slice(0, 5).map((q) => q.id)
  const sol = questionsOf('solucoes').slice(0, 4).map((q) => q.id)
  const keyOf = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, QUESTION_BY_ID.get(id)!.answer]))
  const answer = (ids: string[], hits: number) =>
    ids.map((id, i) => {
      const q = QUESTION_BY_ID.get(id)!
      return { questionId: id, chosen: i < hits ? q.answer : (q.answer + 1) % q.options.length }
    })
  const sub = (aid: string, student: string, ids: string[], hits: number, hoursAgo: number, late = false): Submission => ({
    id: newId('s'),
    assignment_id: aid,
    class_id: cid,
    student_id: student,
    answers: answer(ids, hits),
    correct: hits,
    total: ids.length,
    score: Math.round((100 * hits) / ids.length),
    late,
    submitted_at: ago(hoursAgo),
  })

  const day = (offset: number) => {
    const d = new Date()
    d.setDate(d.getDate() + offset)
    return d
  }
  const lastWeek = weekStart(day(-7))
  const lessonSeed = {
    lessons: [
      { id: 'l-1', class_id: cid, kind: 'aula', title: 'Aula de estequiometria', held_on: isoDate(day(-2)), closes_at: ahead(24 * 5), created_at: ago(48) },
      {
        id: 'l-0', class_id: cid, kind: 'semana', title: `Semana de ${lastWeek.slice(8, 10)}/${lastWeek.slice(5, 7)}`, held_on: lastWeek,
        closes_at: ago(1), created_at: ago(24 * 7),
      },
    ] satisfies Lesson[],
    votes: ['u-bruno', 'u-carla', 'u-davi'].flatMap((st) => [
      { lesson_id: 'l-1', student_id: st },
      { lesson_id: 'l-0', student_id: st },
    ]),
    feedback: [
      { lesson_id: 'l-1', ratings: { clareza: 4, interesse: 5, ritmo: 3 }, comment: 'Os exemplos do laboratório ajudaram muito.' },
      { lesson_id: 'l-1', ratings: { clareza: 3, interesse: 4, ritmo: 2 }, comment: 'A parte de reagente limitante foi rápida demais.' },
      { lesson_id: 'l-1', ratings: { clareza: 5, interesse: 4, ritmo: 4 }, comment: '' },
      { lesson_id: 'l-0', ratings: { geral: 4 }, comment: 'Mais exercícios resolvidos no quadro.' },
      { lesson_id: 'l-0', ratings: { geral: 5 }, comment: '' },
      { lesson_id: 'l-0', ratings: { geral: 3 }, comment: 'Semana puxada com as provas de outras matérias.' },
    ] as Store['feedback'],
    notes: {} as Record<string, TeacherNotes>,
  }

  return {
    ...lessonSeed,
    classes: [
      {
        id: cid,
        name: 'Química II',
        section: 'Técnico em Química · 2º ano · Turma A',
        description: 'Estequiometria, soluções e físico-química.',
        code: 'mol2026',
        owner_id: 'u-prof',
        students_can_post: true,
        archived: false,
        created_at: ago(24 * 20),
      },
    ],
    members: [
      { class_id: cid, user_id: 'u-prof', role: 'teacher', joined_at: ago(24 * 20) },
      ...['u-ana', 'u-bruno', 'u-carla', 'u-davi'].map((u, i) => ({
        class_id: cid,
        user_id: u,
        role: 'student' as Role,
        joined_at: ago(24 * (19 - i)),
      })),
    ],
    posts: [
      {
        id: 'p-1', class_id: cid, author_id: 'u-prof', kind: 'aviso',
        title: 'Prova de estequiometria na sexta',
        body: 'A prova cobre mol, massa molar e reagente limitante. Refaçam a lista no PDEQ até quinta e tragam as dúvidas para a aula.',
        topic_id: 'estequiometria', links: [], attachments: [], pinned: true, created_at: ago(30), edited_at: null,
      },
      {
        id: 'p-2', class_id: cid, author_id: 'u-prof', kind: 'material',
        title: 'Roteiro da aula prática: preparo de soluções',
        body: 'Leiam antes da aula de laboratório. Tragam jaleco e óculos.',
        topic_id: 'solucoes',
        links: [{ title: 'Simulação de titulação no PDEQ', url: `${import.meta.env.BASE_URL}simulacoes/titulacao` }],
        attachments: [{ path: `${cid}/roteiro.pdf`, name: 'roteiro-preparo-de-solucoes.pdf', size: 482_113 }],
        pinned: false, created_at: ago(52), edited_at: null,
      },
      {
        id: 'p-3', class_id: cid, author_id: 'u-bruno', kind: 'aviso', title: '',
        body: 'Alguém entendeu por que na diluição a quantidade de soluto não muda?',
        topic_id: null, links: [], attachments: [], pinned: false, created_at: ago(5), edited_at: null,
      },
    ],
    comments: [
      { id: 'cm-1', post_id: 'p-3', author_id: 'u-ana', body: 'Porque só entra água. O soluto que estava lá continua lá, só ocupa mais volume.', created_at: ago(4) },
      { id: 'cm-2', post_id: 'p-3', author_id: 'u-prof', body: 'Isso, Ana. Por isso C₁V₁ = C₂V₂. Bruno, veja o exemplo da seção 3 do tema Soluções.', created_at: ago(3) },
    ],
    reactions: [
      { post_id: 'p-1', user_id: 'u-ana', emoji: '👍' },
      { post_id: 'p-1', user_id: 'u-carla', emoji: '👍' },
      { post_id: 'p-3', user_id: 'u-davi', emoji: '❓' },
      { post_id: 'p-3', user_id: 'u-carla', emoji: '❓' },
      { post_id: 'p-3', user_id: 'u-bruno', emoji: '💡' },
    ],
    assignments: [
      {
        id: 'a-1', class_id: cid, title: 'Lista 1: mol e massa molar', instructions: 'Resolva com calma e confira as explicações depois de entregar.',
        kind: 'exercicios', topic_ids: ['estequiometria'], question_ids: stq, due_at: ago(24), allow_late: true,
        created_by: 'u-prof', created_at: ago(24 * 6),
      },
      {
        id: 'a-2', class_id: cid, title: 'Soluções: concentração e diluição', instructions: '',
        kind: 'exercicios', topic_ids: ['solucoes'], question_ids: sol, due_at: ahead(48), allow_late: false,
        created_by: 'u-prof', created_at: ago(20),
      },
      {
        id: 'a-3', class_id: cid, title: 'Relatório da aula prática de soluções', instructions: 'Use o roteiro anexo. Entreguem o relatório em PDF ou o link do documento.',
        kind: 'tarefa', topic_ids: ['solucoes'], question_ids: [], due_at: ahead(96), allow_late: true,
        links: [{ title: 'Simulação de titulação no PDEQ', url: '/simulacoes/titulacao' }],
        attachments: [{ path: `${cid}/roteiro-relatorio.pdf`, name: 'roteiro-relatorio.pdf', size: 182_000 }],
        created_by: 'u-prof', created_at: ago(5),
      },
    ],
    keys: { 'a-1': keyOf(stq), 'a-2': keyOf(sol) },
    submissions: [
      sub('a-1', 'u-ana', stq, 5, 40),
      sub('a-1', 'u-bruno', stq, 2, 30),
      sub('a-1', 'u-carla', stq, 4, 10, true),
      sub('a-2', 'u-ana', sol, 3, 2),
      {
        id: newId('s'), assignment_id: 'a-3', class_id: cid, student_id: 'u-bruno', answers: [], correct: 0, total: 0,
        score: null, late: false, submitted_at: ago(1), note: 'Segue o relatório do meu grupo.',
        links: [], attachments: [{ path: `${cid}/entregas/u-bruno/relatorio-bruno.pdf`, name: 'relatorio-bruno.pdf', size: 640_000 }],
        feedback: '', graded_at: null,
      },
    ],
  }
}

const store: Store = seed()
const listeners = new Map<string, Set<() => void>>()
const notify = (classId: string) => listeners.get(classId)?.forEach((l) => l())
const wait = () => new Promise((r) => setTimeout(r, 120))

export function createDemoApi(me: () => string): ClassroomApi {
  const roleIn = (cid: string) => store.members.find((m) => m.class_id === cid && m.user_id === me())?.role
  const requireTeacher = (cid: string) => {
    if (roleIn(cid) !== 'teacher') throw new Error('Você não tem permissão para fazer isso nesta turma.')
  }
  const classOfPost = (pid: string) => store.posts.find((p) => p.id === pid)!.class_id

  return {
    mode: 'demo',

    async myClasses() {
      await wait()
      return store.members
        .filter((m) => m.user_id === me())
        .map((m) => ({ ...store.classes.find((c) => c.id === m.class_id)!, role: m.role }))
    },

    async createClass(name, section, description) {
      await wait()
      const c: ClassRoom = {
        id: newId('c'), name, section, description, code: Math.random().toString(36).slice(2, 9),
        owner_id: me(), students_can_post: true, archived: false, created_at: new Date().toISOString(),
      }
      store.classes.push(c)
      store.members.push({ class_id: c.id, user_id: me(), role: 'teacher', joined_at: c.created_at })
      return c
    },

    async joinClass(code) {
      await wait()
      const c = store.classes.find((x) => x.code === code.trim().toLowerCase() && !x.archived)
      if (!c) throw new Error('Nenhuma turma ativa com esse código.')
      if (!roleIn(c.id)) store.members.push({ class_id: c.id, user_id: me(), role: 'student', joined_at: new Date().toISOString() })
      return c.id
    },

    async getClass(id) {
      await wait()
      const c = store.classes.find((x) => x.id === id)
      const role = roleIn(id)
      return c && role ? { ...c, role } : null
    },

    async updateClass(id, patch) {
      requireTeacher(id)
      Object.assign(store.classes.find((c) => c.id === id)!, patch)
      notify(id)
    },

    async regenerateCode(id) {
      requireTeacher(id)
      const c = store.classes.find((x) => x.id === id)!
      c.code = Math.random().toString(36).slice(2, 9)
      return c.code
    },

    async deleteClass(id) {
      store.classes = store.classes.filter((c) => c.id !== id)
      store.members = store.members.filter((m) => m.class_id !== id)
    },

    async roster(classId) {
      await wait()
      const teacher = roleIn(classId) === 'teacher'
      return store.members
        .filter((m) => m.class_id === classId)
        .map((m) => {
          const u = DEMO_USERS.find((x) => x.id === m.user_id)!
          return { user_id: u.id, full_name: u.full_name, avatar_url: null, email: teacher ? u.email : null, phone: teacher ? '98988887777' : null, role: m.role, joined_at: m.joined_at }
        })
        .sort((a, b) => (a.role === b.role ? a.full_name.localeCompare(b.full_name) : a.role === 'teacher' ? -1 : 1))
    },

    async setRole(classId, userId, role) {
      requireTeacher(classId)
      store.members.find((m) => m.class_id === classId && m.user_id === userId)!.role = role
    },

    async removeMember(classId, userId) {
      if (userId !== me()) requireTeacher(classId)
      store.members = store.members.filter((m) => !(m.class_id === classId && m.user_id === userId))
    },

    async feed(classId) {
      await wait()
      const posts = store.posts
        .filter((p) => p.class_id === classId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(({ author_id, ...p }) => ({ ...p, author: person(author_id) }))
      const ids = new Set(posts.map((p) => p.id))
      return {
        posts,
        comments: store.comments
          .filter((c) => ids.has(c.post_id))
          .map(({ author_id, ...c }) => ({ ...c, author: person(author_id) })),
        reactions: store.reactions.filter((r) => ids.has(r.post_id)),
      }
    },

    async createPost(classId, post) {
      await wait()
      const cls = store.classes.find((c) => c.id === classId)!
      const teacher = roleIn(classId) === 'teacher'
      if (!teacher && (post.kind === 'material' || post.pinned || !cls.students_can_post)) {
        throw new Error('Você não tem permissão para fazer isso nesta turma.')
      }
      store.posts.push({ ...post, id: newId('p'), class_id: classId, author_id: me(), created_at: new Date().toISOString(), edited_at: null })
      notify(classId)
    },

    async updatePost(postId, patch) {
      const p = store.posts.find((x) => x.id === postId)!
      Object.assign(p, patch, { edited_at: new Date().toISOString() })
      notify(p.class_id)
    },

    async deletePost(postId) {
      const cid = classOfPost(postId)
      store.posts = store.posts.filter((p) => p.id !== postId)
      notify(cid)
    },

    async addComment(postId, body) {
      store.comments.push({ id: newId('cm'), post_id: postId, author_id: me(), body, created_at: new Date().toISOString() })
      notify(classOfPost(postId))
    },

    async deleteComment(commentId) {
      const c = store.comments.find((x) => x.id === commentId)!
      store.comments = store.comments.filter((x) => x.id !== commentId)
      notify(classOfPost(c.post_id))
    },

    async toggleReaction(postId, emoji, on) {
      store.reactions = store.reactions.filter((r) => !(r.post_id === postId && r.user_id === me() && r.emoji === emoji))
      if (on) store.reactions.push({ post_id: postId, user_id: me(), emoji })
      notify(classOfPost(postId))
    },

    async uploadFile(classId, file, forDelivery) {
      if (!forDelivery) requireTeacher(classId)
      await wait()
      const folder = forDelivery ? `${classId}/entregas/${me()}` : classId
      return { path: `${folder}/${file.name}`, name: file.name, size: file.size }
    },

    async fileUrl() {
      return 'data:text/plain;charset=utf-8,Arquivo%20de%20demonstra%C3%A7%C3%A3o'
    },

    async removeFiles() {},

    subscribe(classId, onChange) {
      const set = listeners.get(classId) ?? new Set()
      set.add(onChange)
      listeners.set(classId, set)
      return () => set.delete(onChange)
    },

    async assignments(classId) {
      await wait()
      return store.assignments.filter((a) => a.class_id === classId).sort((a, b) => b.created_at.localeCompare(a.created_at))
    },

    async createAssignment(classId, a, key) {
      requireTeacher(classId)
      await wait()
      const id = newId('a')
      store.assignments.push({ ...a, id, class_id: classId, created_by: me(), created_at: new Date().toISOString() })
      store.keys[id] = key
      notify(classId)
      return id
    },

    async updateAssignment(id, patch) {
      Object.assign(store.assignments.find((a) => a.id === id)!, patch)
    },

    async deleteAssignment(id) {
      const a = store.assignments.find((x) => x.id === id)!
      requireTeacher(a.class_id)
      store.assignments = store.assignments.filter((x) => x.id !== id)
      store.submissions = store.submissions.filter((s) => s.assignment_id !== id)
      notify(a.class_id)
    },

    async submissions(classId) {
      await wait()
      const teacher = roleIn(classId) === 'teacher'
      return store.submissions.filter((s) => s.class_id === classId && (teacher || s.student_id === me()))
    },

    async submit(assignmentId, answers) {
      await wait()
      const a = store.assignments.find((x) => x.id === assignmentId)!
      if (store.submissions.some((s) => s.assignment_id === assignmentId && s.student_id === me())) {
        throw new Error('Você já entregou esta atividade.')
      }
      const late = Boolean(a.due_at && Date.now() > Date.parse(a.due_at))
      if (late && !a.allow_late) throw new Error('O prazo desta atividade terminou.')
      const key = store.keys[assignmentId]
      const seen = new Set<string>()
      let correct = 0
      for (const ans of answers) {
        if (seen.has(ans.questionId) || !a.question_ids.includes(ans.questionId)) continue
        seen.add(ans.questionId)
        if (ans.chosen !== null && key[ans.questionId] === ans.chosen) correct++
      }
      const s: Submission = {
        id: newId('s'), assignment_id: assignmentId, class_id: a.class_id, student_id: me(), answers,
        correct, total: a.question_ids.length, score: Math.round((100 * correct) / a.question_ids.length),
        late, submitted_at: new Date().toISOString(),
      }
      store.submissions.push(s)
      notify(a.class_id)
      return s
    },

    async allowRetry(submissionId) {
      const s = store.submissions.find((x) => x.id === submissionId)!
      requireTeacher(s.class_id)
      store.submissions = store.submissions.filter((x) => x.id !== submissionId)
      notify(s.class_id)
    },

    async createTask(classId, t) {
      requireTeacher(classId)
      await wait()
      const id = newId('a')
      store.assignments.push({ ...t, kind: 'tarefa', question_ids: [], id, class_id: classId, created_by: me(), created_at: new Date().toISOString() })
      notify(classId)
      return id
    },

    async submitTask(assignmentId, d) {
      await wait()
      const a = store.assignments.find((x) => x.id === assignmentId)!
      if (store.submissions.some((s) => s.assignment_id === assignmentId && s.student_id === me())) {
        throw new Error('Você já entregou esta atividade.')
      }
      const late = Boolean(a.due_at && Date.now() > Date.parse(a.due_at))
      if (late && !a.allow_late) throw new Error('O prazo desta atividade terminou.')
      if (!d.note.trim() && !d.links.length && !d.attachments.length) throw new Error('Anexe um arquivo, um link ou escreva um comentário.')
      const s: Submission = {
        id: newId('s'), assignment_id: assignmentId, class_id: a.class_id, student_id: me(), answers: [],
        correct: 0, total: 0, score: null, late, submitted_at: new Date().toISOString(),
        ...d, feedback: '', graded_at: null,
      }
      store.submissions.push(s)
      notify(a.class_id)
      return s
    },

    async cancelTask(submissionId) {
      const s = store.submissions.find((x) => x.id === submissionId)!
      if (s.student_id !== me()) throw new Error('Você não tem permissão para fazer isso nesta turma.')
      if (s.graded_at) throw new Error('O professor já avaliou esta entrega; ela não pode mais ser desfeita.')
      store.submissions = store.submissions.filter((x) => x.id !== submissionId)
      notify(s.class_id)
    },

    async lessons(classId) {
      await wait()
      if (!roleIn(classId)) throw new Error('Você não tem permissão para fazer isso nesta turma.')
      return store.lessons.filter((l) => l.class_id === classId).sort((a, b) => b.held_on.localeCompare(a.held_on))
    },

    async myLessonVotes(classId) {
      const ids = new Set(store.lessons.filter((l) => l.class_id === classId).map((l) => l.id))
      return store.votes.filter((v) => v.student_id === me() && ids.has(v.lesson_id)).map((v) => v.lesson_id)
    },

    async createLesson(classId, title, heldOn) {
      requireTeacher(classId)
      await wait()
      const l: Lesson = {
        id: newId('l'), class_id: classId, kind: 'aula', title: title.trim(), held_on: heldOn,
        closes_at: ahead(24 * 7), created_at: new Date().toISOString(),
      }
      store.lessons.push(l)
      notify(classId)
      return l
    },

    async deleteLesson(lessonId) {
      const l = store.lessons.find((x) => x.id === lessonId)!
      requireTeacher(l.class_id)
      store.lessons = store.lessons.filter((x) => x.id !== lessonId)
      store.votes = store.votes.filter((v) => v.lesson_id !== lessonId)
      store.feedback = store.feedback.filter((f) => f.lesson_id !== lessonId)
      notify(l.class_id)
    },

    async rateLesson(lessonId, ratings, comment) {
      await wait()
      const l = store.lessons.find((x) => x.id === lessonId)!
      if (roleIn(l.class_id) !== 'student') throw new Error('Só estudantes da turma avaliam a aula.')
      if (Date.now() > Date.parse(l.closes_at)) throw new Error('A avaliação desta aula já foi encerrada.')
      if (store.votes.some((v) => v.lesson_id === lessonId && v.student_id === me())) throw new Error('Você já respondeu esta avaliação.')
      store.votes.push({ lesson_id: lessonId, student_id: me() })
      store.feedback.push({ lesson_id: lessonId, ratings, comment: comment.trim().slice(0, 1000) })
      notify(l.class_id)
    },

    async rateWeek(classId, ratings, comment) {
      if (roleIn(classId) !== 'student') throw new Error('Só estudantes da turma dão a opinião da semana.')
      const monday = weekStart(new Date())
      let l = store.lessons.find((x) => x.class_id === classId && x.kind === 'semana' && x.held_on === monday)
      if (!l) {
        const end = new Date(`${monday}T00:00:00`)
        end.setDate(end.getDate() + 7)
        l = {
          id: newId('l'), class_id: classId, kind: 'semana', title: `Semana de ${monday.slice(8, 10)}/${monday.slice(5, 7)}`,
          held_on: monday, closes_at: end.toISOString(), created_at: new Date().toISOString(),
        }
        store.lessons.push(l)
      }
      await this.rateLesson(l.id, ratings, comment)
    },

    async lessonResults(lessonId): Promise<LessonResults> {
      await wait()
      const l = store.lessons.find((x) => x.id === lessonId)!
      requireTeacher(l.class_id)
      const rows = store.feedback.filter((f) => f.lesson_id === lessonId)
      const students = store.members.filter((m) => m.class_id === l.class_id && m.role === 'student').length
      if (rows.length < 3) return { responses: rows.length, students, averages: null, distribution: null, comments: null }
      const keys = [...new Set(rows.flatMap((r) => Object.keys(r.ratings)))]
      const averages: Record<string, number> = {}
      const distribution: Record<string, number[]> = {}
      for (const k of keys) {
        const vals = rows.map((r) => r.ratings[k]).filter((v): v is number => typeof v === 'number')
        averages[k] = Math.round((10 * vals.reduce((t, v) => t + v, 0)) / vals.length) / 10
        distribution[k] = [1, 2, 3, 4, 5].map((n) => vals.filter((v) => v === n).length)
      }
      const comments = rows.map((r) => r.comment).filter(Boolean).sort((a, b) => a.localeCompare(b))
      return { responses: rows.length, students, averages, distribution, comments }
    },

    async teacherNotes(lessonId) {
      const l = store.lessons.find((x) => x.id === lessonId)!
      requireTeacher(l.class_id)
      return store.notes[lessonId] ?? null
    },

    async saveTeacherNotes(lessonId, n) {
      const l = store.lessons.find((x) => x.id === lessonId)!
      requireTeacher(l.class_id)
      await wait()
      store.notes[lessonId] = { ...n, updated_at: new Date().toISOString() }
    },

    async gradeTask(submissionId, score, feedback) {
      const s = store.submissions.find((x) => x.id === submissionId)!
      requireTeacher(s.class_id)
      if (!(score >= 0 && score <= 100)) throw new Error('A nota vai de 0 a 100.')
      Object.assign(s, { score: Math.round(score), feedback, graded_at: new Date().toISOString() })
      notify(s.class_id)
    },
  }
}
