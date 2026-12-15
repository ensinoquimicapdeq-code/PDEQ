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

/* ---------- Termo de uso e olimpíadas (migração 0007) ---------- */

export interface Consent {
  terms_version: string
  accepted_at: string
  minor: boolean
  guardian_name: string | null
  show_in_ranking: boolean
}

export interface OlympiadSummary {
  id: string
  title: string
  description: string
  starts_at: string
  ends_at: string
  organizer: boolean
  classes: number
  rounds: number
}

export interface NewOlympiad {
  title: string
  description: string
  starts_at: string
  ends_at: string
}

export interface OlympiadRound {
  id: string
  title: string
  position: number
  opens_at: string
  closes_at: string
  total: number
  /** null antes de a fase abrir (só organizadores veem antes) */
  question_ids: string[] | null
  /** Minhas respostas nesta fase */
  answered: number
  correct: number
  points: number
  /** Só para organizadores */
  players: number | null
}

export interface OlympiadDetail extends NewOlympiad {
  id: string
  /** Hora do servidor */
  now: string
  organizer: boolean
  creator: boolean
  /** Código para outro professor organizar junto (só organizadores) */
  code: string | null
  organizers: string[]
  classes: Array<{ id: string; name: string; section: string; mine: boolean }>
  rounds: OlympiadRound[]
  me: { student: boolean; consent: boolean; show_in_ranking: boolean; points: number; streak: number }
}

export interface NewRound {
  title: string
  opens_at: string
  closes_at: string
  question_ids: string[]
}

export interface OlympiadAnswer {
  question_id: string
  choice: number
  correct: boolean
  points: number
}

export interface OlympiadAnswerResult {
  correct: boolean
  /** Índice da alternativa certa */
  answer: number
  points: number
  /** Acertos seguidos nesta fase, contando este */
  combo: number
}

export interface OlympiadBoard {
  students: Array<{
    name: string
    class: string | null
    points: number
    correct: number
    answered: number
    streak: number
    me: boolean
    /** O estudante não quis aparecer: só ele e o professor dele veem */
    private: boolean
  }>
  classes: Array<{ name: string; section: string; players: number; points: number; average: number }>
}

export interface OlympiadEvent {
  name: string
  class: string | null
  round: string
  correct: number
  total: number
  points: number
  at: string
  me: boolean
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
/* ---------- Campanhas (migração 0008) ---------- */

export type ActivityKind = 'palestra' | 'oficina' | 'seminario' | 'minicurso' | 'mesa' | 'visita' | 'outro'

export interface NewCampaign {
  title: string
  description: string
  place: string
  /** AAAA-MM-DD */
  starts_on: string
  ends_on: string
}

export interface CampaignSummary extends NewCampaign {
  id: string
  organizer: boolean
  classes: number
  activities: number
}

export interface NewActivity {
  kind: ActivityKind
  title: string
  description: string
  speaker: string
  place: string
  starts_at: string
  ends_at: string
  /** null: sem limite de vagas */
  capacity: number | null
}

export interface CampaignActivity extends NewActivity {
  id: string
  /** Inscritos (sem contar quem veio sem se inscrever) */
  taken: number
  /** Eu me inscrevi / estive presente */
  signed: boolean
  attended: boolean
  /** Presentes (só para organizadores) */
  present: number | null
}

export interface CampaignDetail extends NewCampaign {
  id: string
  now: string
  organizer: boolean
  creator: boolean
  code: string | null
  organizers: string[]
  classes: Array<{ id: string; name: string; section: string; mine: boolean }>
  activities: CampaignActivity[]
  me: { student: boolean; minutes: number }
}

export interface AttendanceRow {
  user_id: string
  name: string
  class: string
  signed: boolean
  attended: boolean
}

export interface CampaignReportRow {
  name: string
  class: string
  signed: number
  attended: number
  minutes: number
}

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

  /** Meu aceite do termo de uso (null: ainda não aceitei a versão atual). */
  myConsent(): Promise<Consent | null>
  acceptTerms(minor: boolean, guardianName: string, showInRanking: boolean): Promise<void>
  setRankingVisibility(show: boolean): Promise<void>
  myOlympiads(): Promise<OlympiadSummary[]>
  createOlympiad(o: NewOlympiad, classIds: string[]): Promise<string>
  updateOlympiad(id: string, o: NewOlympiad): Promise<void>
  deleteOlympiad(id: string): Promise<void>
  /** Professor entra como organizador com o código. Devolve o id. */
  joinOlympiad(code: string): Promise<string>
  setOlympiadClass(olympiadId: string, classId: string, included: boolean): Promise<void>
  olympiad(id: string): Promise<OlympiadDetail>
  saveRound(olympiadId: string, roundId: string | null, r: NewRound, answerKey: Record<string, number>): Promise<string>
  deleteRound(roundId: string): Promise<void>
  myRoundAnswers(roundId: string): Promise<OlympiadAnswer[]>
  answerOlympiad(roundId: string, questionId: string, choice: number): Promise<OlympiadAnswerResult>
  olympiadBoard(olympiadId: string): Promise<OlympiadBoard>
  olympiadFeed(olympiadId: string): Promise<OlympiadEvent[]>

  myCampaigns(): Promise<CampaignSummary[]>
  createCampaign(c: NewCampaign, classIds: string[]): Promise<string>
  updateCampaign(id: string, c: NewCampaign): Promise<void>
  deleteCampaign(id: string): Promise<void>
  /** Professor entra como organizador com o código. Devolve o id. */
  joinCampaign(code: string): Promise<string>
  setCampaignClass(campaignId: string, classId: string, included: boolean): Promise<void>
  campaign(id: string): Promise<CampaignDetail>
  saveActivity(campaignId: string, activityId: string | null, a: NewActivity): Promise<string>
  deleteActivity(activityId: string): Promise<void>
  /** Estudante se inscreve (true) ou cancela (false). */
  signUpActivity(activityId: string, signed: boolean): Promise<void>
  attendance(activityId: string): Promise<AttendanceRow[]>
  setAttendance(activityId: string, studentId: string, present: boolean): Promise<void>
  campaignReport(campaignId: string): Promise<CampaignReportRow[]>
}
