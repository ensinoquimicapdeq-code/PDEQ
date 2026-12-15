/** Tipos das tabelas de supabase/migrations/0001_turmas.sql, como o site os usa. */
import type { QuizQuestion } from './quiz'

export type Role = 'teacher' | 'student'

export interface Person {
  id: string
  full_name: string
  avatar_url: string | null
}

export interface ClassRoom {
  id: string
  name: string
  section: string
  description: string
  code: string
  owner_id: string
  students_can_post: boolean
  archived: boolean
  created_at: string
}

export interface MyClass extends ClassRoom {
  role: Role
}

export interface RosterEntry {
  user_id: string
  full_name: string
  avatar_url: string | null
  /** Só vem preenchido para professores */
  email: string | null
  /** Só dígitos; só vem preenchido para professores */
  phone: string | null
  role: Role
  joined_at: string
}

export interface LinkItem {
  title: string
  url: string
}

export interface Attachment {
  path: string
  name: string
  size: number
}

export type PostKind = 'aviso' | 'material'

export interface Post {
  id: string
  class_id: string
  kind: PostKind
  title: string
  body: string
  topic_id: string | null
  links: LinkItem[]
  attachments: Attachment[]
  pinned: boolean
  created_at: string
  edited_at: string | null
  author: Person
}

export interface Comment {
  id: string
  post_id: string
  body: string
  created_at: string
  author: Person
}

export const REACTIONS = ['👍', '💡', '❓', '🎉'] as const
export type Reaction = (typeof REACTIONS)[number]
export const REACTION_LABEL: Record<Reaction, string> = {
  '👍': 'Curti',
  '💡': 'Entendi',
  '❓': 'Tenho dúvida',
  '🎉': 'Comemorar',
}

export interface PostReaction {
  post_id: string
  user_id: string
  emoji: Reaction
}

/** tarefa: só orientações, arquivos e links; o aluno entrega o que fez e o professor dá a nota. */
export type AssignmentKind = 'exercicios' | 'simulado' | 'tarefa'

export interface Assignment {
  id: string
  class_id: string
  title: string
  instructions: string
  kind: AssignmentKind
  topic_ids: string[]
  question_ids: string[]
  /** Só em tarefas (vazio nas listas). Opcional: bancos sem a migração 0004 não têm a coluna. */
  links?: LinkItem[]
  attachments?: Attachment[]
  due_at: string | null
  allow_late: boolean
  created_by: string
  created_at: string
}

export interface SubmissionAnswer {
  questionId: string
  /** Índice original da alternativa, ou null em branco */
  chosen: number | null
}

export interface Submission {
  id: string
  assignment_id: string
  class_id: string
  student_id: string
  answers: SubmissionAnswer[]
  correct: number
  total: number
  /** null: tarefa entregue que o professor ainda não avaliou */
  score: number | null
  late: boolean
  submitted_at: string
  /** Campos das tarefas (migração 0004) */
  note?: string
  links?: LinkItem[]
  attachments?: Attachment[]
  feedback?: string
  graded_at?: string | null
}

export interface TaskDelivery {
  note: string
  links: LinkItem[]
  attachments: Attachment[]
}

export interface NewTask {
  title: string
  instructions: string
  topic_ids: string[]
  links: LinkItem[]
  attachments: Attachment[]
  due_at: string | null
  allow_late: boolean
}

export interface NewPost {
  kind: PostKind
  title: string
  body: string
  topic_id: string | null
  links: LinkItem[]
  attachments: Attachment[]
  pinned: boolean
}

export interface NewAssignment {
  title: string
  instructions: string
  kind: AssignmentKind
  topic_ids: string[]
  question_ids: string[]
  due_at: string | null
  allow_late: boolean
}

export interface Lesson {
  id: string
  class_id: string
  /** aula: o professor pede; semana: opinião da semana, criada no primeiro voto */
  kind: 'aula' | 'semana'
  title: string
  /** AAAA-MM-DD (na semana, a segunda-feira) */
  held_on: string
  closes_at: string
  created_at: string
}

export type Ratings = Record<string, number>

/** Resumo anônimo. Com menos de 3 respostas, só a contagem (o resto vem null). */
export interface LessonResults {
  responses: number
  students: number
  averages: Record<string, number> | null
  /** Quantos deram 1, 2, 3, 4 e 5 em cada item */
  distribution: Record<string, number[]> | null
  comments: string[] | null
}

export interface TeacherNotes {
  self_ratings: Ratings
  class_ratings: Ratings
  note: string
  updated_at?: string
}

export interface Quiz {
  id: string
  class_id: string
  title: string
  questions: QuizQuestion[]
  created_at: string
  updated_at: string
}

export type QuizStatus = 'lobby' | 'question' | 'reveal' | 'finished'
export type QuizAction = 'next' | 'reveal' | 'finish'

/** Uma partida jogada (para o professor rever o placar). */
export interface QuizSession {
  id: string
  quiz_id: string
  class_id: string
  title: string
  status: QuizStatus
  created_at: string
  finished_at: string | null
}

export interface LiveQuiz {
  id: string
  title: string
  status: QuizStatus
}

export interface QuizStanding {
  name: string
  score: number
  me: boolean
}

/** O que as telas da partida mostram (função quiz_state). O aluno nunca recebe a resposta antes da hora. */
export interface QuizState {
  id: string
  class_id: string
  title: string
  status: QuizStatus
  /** -1 na sala de espera */
  current: number
  total: number
  started_at: string | null
  /** Hora do servidor, para acertar o cronômetro */
  now: string
  seconds: number | null
  question: { prompt: string; options: string[] } | null
  players: number
  answered: number
  /** Só na sala de espera */
  names: string[] | null
  /** Só na revelação */
  reveal: { answer: number; counts: number[] } | null
  /** Revelação: os 5 primeiros. Fim: os 5 primeiros (aluno) ou todos (professor). */
  leaderboard: QuizStanding[] | null
  /** null para o professor */
  me: {
    joined: boolean
    choice: number | null
    correct: boolean | null
    points: number | null
    score: number
    rank: number
    streak: number
  } | null
}

export interface Feed {
  posts: Post[]
  comments: Comment[]
  reactions: PostReaction[]
}

/**
 * Tudo que as telas de turma pedem ao servidor. Há duas implementações:
 * Supabase (produção) e demonstração em memória (desenvolvimento e testes).
 */
export interface ClassroomApi {
  readonly mode: 'supabase' | 'demo'
  myClasses(): Promise<MyClass[]>
  createClass(name: string, section: string, description: string): Promise<ClassRoom>
  joinClass(code: string): Promise<string>
  getClass(id: string): Promise<MyClass | null>
  updateClass(id: string, patch: Partial<Pick<ClassRoom, 'name' | 'section' | 'description' | 'students_can_post' | 'archived'>>): Promise<void>
  regenerateCode(id: string): Promise<string>
  deleteClass(id: string): Promise<void>
  roster(classId: string): Promise<RosterEntry[]>
  setRole(classId: string, userId: string, role: Role): Promise<void>
  removeMember(classId: string, userId: string): Promise<void>

  feed(classId: string): Promise<Feed>
  createPost(classId: string, post: NewPost): Promise<void>
  updatePost(postId: string, patch: Partial<NewPost>): Promise<void>
  deletePost(postId: string): Promise<void>
  addComment(postId: string, body: string): Promise<void>
  deleteComment(commentId: string): Promise<void>
  toggleReaction(postId: string, emoji: Reaction, on: boolean): Promise<void>
  /** Professor: pasta da turma. Aluno, com forDelivery: pasta da própria entrega. */
  uploadFile(classId: string, file: File, forDelivery?: boolean): Promise<Attachment>
  fileUrl(path: string): Promise<string>
  removeFiles(paths: string[]): Promise<void>
  /** Avisa quando algo muda no mural ou nas entregas. Devolve a função para parar. */
  subscribe(classId: string, onChange: () => void): () => void

  assignments(classId: string): Promise<Assignment[]>
  createAssignment(classId: string, a: NewAssignment, answerKey: Record<string, number>): Promise<string>
  updateAssignment(id: string, patch: Partial<Pick<Assignment, 'title' | 'instructions' | 'due_at' | 'allow_late'>>): Promise<void>
  deleteAssignment(id: string): Promise<void>
  /** Professor: todas da turma. Aluno: só as próprias (garantido pelo servidor). */
  submissions(classId: string): Promise<Submission[]>
  submit(assignmentId: string, answers: SubmissionAnswer[]): Promise<Submission>
  allowRetry(submissionId: string): Promise<void>

  createTask(classId: string, t: NewTask): Promise<string>
  submitTask(assignmentId: string, d: TaskDelivery): Promise<Submission>
  /** Aluno desfaz o envio de uma tarefa ainda sem nota. */
  cancelTask(submissionId: string): Promise<void>
  gradeTask(submissionId: string, score: number, feedback: string): Promise<void>

  lessons(classId: string): Promise<Lesson[]>
  /** Ids das avaliações que eu já respondi (só os meus votos; as respostas são anônimas). */
  myLessonVotes(classId: string): Promise<string[]>
  createLesson(classId: string, title: string, heldOn: string): Promise<Lesson>
  deleteLesson(lessonId: string): Promise<void>
  rateLesson(lessonId: string, ratings: Ratings, comment: string): Promise<void>
  rateWeek(classId: string, ratings: Ratings, comment: string): Promise<void>
  lessonResults(lessonId: string): Promise<LessonResults>
  teacherNotes(lessonId: string): Promise<TeacherNotes | null>
  saveTeacherNotes(lessonId: string, notes: TeacherNotes): Promise<void>

  /** Professor: quizzes da turma, com as respostas. */
  quizzes(classId: string): Promise<Quiz[]>
  /** Professor: partidas recentes. */
  quizSessions(classId: string): Promise<QuizSession[]>
  /** Cria (id null) ou altera. Devolve o id. */
  saveQuiz(classId: string, id: string | null, title: string, questions: QuizQuestion[]): Promise<string>
  deleteQuiz(id: string): Promise<void>
  /** Partida aberta na turma, se houver. */
  liveQuiz(classId: string): Promise<LiveQuiz | null>
  startQuiz(quizId: string): Promise<string>
  quizControl(sessionId: string, action: QuizAction): Promise<void>
  joinQuiz(sessionId: string): Promise<void>
  answerQuiz(sessionId: string, question: number, choice: number): Promise<void>
  quizState(sessionId: string): Promise<QuizState>
}
