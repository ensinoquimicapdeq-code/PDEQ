/**
 * Implementação de demonstração, em memória, só para desenvolvimento e testes
 * (ative com VITE_PDEQ_DEMO=1 em `npm run dev`). Imita as regras do banco de
 * forma simplificada; a fonte da verdade continua sendo supabase/migrations.
 */
import { QUESTION_BY_ID, questionsOf } from '../content'
import type {
  AttendanceRow,
  CampaignActivity,
  NewActivity,
  Consent,
  OlympiadAnswer,
  OlympiadBoard,
  OlympiadEvent,
  OlympiadRound,
  Assignment,
  ClassroomApi,
  ClassRoom,
  Comment,
  Lesson,
  LessonResults,
  Person,
  Post,
  PostReaction,
  Quiz,
  QuizSession,
  QuizState,
  Ratings,
  Role,
  Submission,
  TeacherNotes,
} from './types'
import { isoDate, weekStart } from './lessons'
import { pointsFor, shortName, type QuizQuestion } from './quiz'
import { TERMS_VERSION, displayName, localDay, pointsFor as olympiadPoints, streakFrom } from '../olympiad/logic'

export const DEMO_USERS = [
  { id: 'u-prof', full_name: 'Prof.ª Helena Duarte', email: 'helena@exemplo.edu.br' },
  { id: 'u-ana', full_name: 'Ana Beatriz Lima', email: 'ana@exemplo.com' },
  { id: 'u-bruno', full_name: 'Bruno Sousa', email: 'bruno@exemplo.com' },
  { id: 'u-carla', full_name: 'Carla Mendes', email: 'carla@exemplo.com' },
  { id: 'u-davi', full_name: 'Davi Rocha', email: 'davi@exemplo.com' },
  { id: 'u-joao', full_name: 'João Pedro Alves', email: 'joao@exemplo.com' },
  { id: 'u-lia', full_name: 'Lia Ferreira Santos', email: 'lia@exemplo.com' },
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
  quizzes: Quiz[]
  qsessions: Array<QuizSession & { questions: QuizQuestion[]; current: number; started_at: string | null }>
  qplayers: Array<{ session_id: string; student_id: string; joined_at: string }>
  qanswers: Array<{ session_id: string; student_id: string; question: number; choice: number; correct: boolean; points: number; ms: number }>
  consents: Record<string, Consent>
  olympiads: Array<{ id: string; title: string; description: string; starts_at: string; ends_at: string; created_by: string; code: string }>
  organizers: Array<{ olympiad_id: string; user_id: string }>
  oclasses: Array<{ olympiad_id: string; class_id: string; added_at: string }>
  rounds: Array<{ id: string; olympiad_id: string; title: string; position: number; opens_at: string; closes_at: string; question_ids: string[] }>
  oanswers: Array<OlympiadAnswer & { round_id: string; student_id: string; class_id: string; answered_at: string }>
  campaigns: Array<{ id: string; title: string; description: string; place: string; starts_on: string; ends_on: string; created_by: string; code: string }>
  corganizers: Array<{ campaign_id: string; user_id: string }>
  cclasses: Array<{ campaign_id: string; class_id: string; added_at: string }>
  activities: Array<NewActivity & { id: string; campaign_id: string }>
  csignups: Array<{ activity_id: string; student_id: string; walk_in: boolean; attended: boolean }>
}

const DEMO_QUIZ: QuizQuestion[] = [
  { prompt: 'Qual grupo funcional caracteriza os álcoois?', options: ['Hidroxila (–OH) em carbono saturado', 'Carbonila (C=O) no meio da cadeia', 'Carboxila (–COOH)', 'Amino (–NH₂)'], answer: 0, seconds: 20 },
  { prompt: 'Quantos carbonos indica o prefixo "pent"?', options: ['3', '4', '5', '6'], answer: 2, seconds: 15 },
  { prompt: 'Qual a hibridização do carbono numa ligação tripla?', options: ['sp', 'sp²', 'sp³'], answer: 0, seconds: 20 },
  { prompt: 'Propan-1-ol e metoxietano são isômeros de…', options: ['Cadeia', 'Posição', 'Função', 'Metameria'], answer: 2, seconds: 20 },
  { prompt: 'O benzeno é um hidrocarboneto aromático.', options: ['Verdadeiro', 'Falso'], answer: 0, seconds: 10 },
]

/* Semana da Química de exemplo: começou ontem e vai até daqui a 3 dias. */
function campaignSeed(): Pick<Store, 'campaigns' | 'corganizers' | 'cclasses' | 'activities' | 'csignups'> {
  const today = localDay(Date.now())
  const day = (n: number) => {
    const d = new Date(`${today}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() + n)
    return d.toISOString().slice(0, 10)
  }
  const at = (n: number, hm: string) => new Date(`${day(n)}T${hm}:00-03:00`).toISOString()
  const A = (id: string, kind: NewActivity['kind'], title: string, speaker: string, place: string, starts_at: string, ends_at: string, capacity: number | null, description = '') =>
    ({ id, campaign_id: 'k-1', kind, title, speaker, place, starts_at, ends_at, capacity, description })
  // o seminário está acontecendo agora (e sempre no dia de hoje)
  const liveStart = new Date(Math.max(Date.parse(at(0, '00:00')), Date.now() - 1_800_000)).toISOString()
  const sign = (activity_id: string, ids: string[], attended = false) => ids.map((student_id) => ({ activity_id, student_id, walk_in: false, attended }))
  return {
    campaigns: [
      {
        id: 'k-1', title: 'Semana da Química 2026', place: 'IFMA Campus Monte Castelo',
        description: 'Palestras, oficinas e os seminários das turmas. Inscreva-se nas atividades que quiser: a presença conta como horas complementares.',
        starts_on: day(-1), ends_on: day(3), created_by: 'u-prof', code: 'semq2026',
      },
    ],
    corganizers: [{ campaign_id: 'k-1', user_id: 'u-prof' }],
    cclasses: [
      { campaign_id: 'k-1', class_id: 'c-quimica2', added_at: ago(24 * 10) },
      { campaign_id: 'k-1', class_id: 'c-quimica1', added_at: ago(24 * 10) },
    ],
    activities: [
      A('ka-1', 'palestra', 'Abertura: a química do dia a dia', 'Prof.ª Helena Duarte', 'Auditório', at(-1, '08:00'), at(-1, '10:00'), null),
      A('ka-2', 'seminario', 'Seminário: tratamento de água em São Luís', 'Turma Química II', 'Sala 12', liveStart, new Date(Date.parse(liveStart) + 2 * 3_600_000).toISOString(), 40,
        'Os grupos apresentam o que viram na visita à estação da Caema.'),
      A('ka-3', 'oficina', 'Oficina de sabão artesanal', 'Prof. Marcos Ribeiro', 'Laboratório 2', at(1, '09:00'), at(1, '11:00'), 3,
        'Saponificação na prática. Use calça comprida e sapato fechado.'),
      A('ka-4', 'palestra', 'Química forense: como a perícia trabalha', 'Dra. Joana Castro (Polícia Científica)', 'Auditório', at(1, '09:30'), at(1, '10:30'), null),
      A('ka-5', 'minicurso', 'Minicurso de titulação', 'Prof.ª Helena Duarte', 'Laboratório 1', at(1, '14:00'), at(1, '17:00'), 2),
      A('ka-6', 'visita', 'Visita técnica à estação de tratamento', 'Caema', 'Saída do portão principal', at(2, '08:00'), at(2, '12:00'), 20),
      A('ka-7', 'mesa', 'Mesa-redonda: carreiras na química', 'Egressos do curso técnico', 'Auditório', at(3, '15:00'), at(3, '17:00'), null),
    ],
    csignups: [
      ...sign('ka-1', ['u-ana', 'u-bruno', 'u-carla', 'u-joao'], true),
      ...sign('ka-1', ['u-davi']),
      ...sign('ka-2', ['u-bruno', 'u-carla', 'u-lia']),
      ...sign('ka-3', ['u-carla', 'u-joao']),
      ...sign('ka-5', ['u-bruno', 'u-lia']),
      ...sign('ka-6', ['u-ana', 'u-carla']),
    ],
  }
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

  // Olimpíada com duas turmas: Química II (acima) e Química I.
  const c1 = 'c-quimica1'
  const rounds = [
    { id: 'r-1', title: 'Fase 1: cadeias carbônicas', topic: 'cadeias-carbonicas', opens: -24 * 4, closes: 24 * 3 },
    { id: 'r-2', title: 'Fase 2: funções orgânicas', topic: 'funcoes-organicas', opens: -2, closes: 24 * 7 },
    { id: 'r-3', title: 'Fase 3: isomeria', topic: 'isomeria', opens: 24 * 8, closes: 24 * 12 },
  ].map((r, i) => ({
    id: r.id, olympiad_id: 'o-1', title: r.title, position: i + 1, opens_at: r.opens > 0 ? ahead(r.opens) : ago(-r.opens),
    closes_at: ahead(r.closes), question_ids: questionsOf(r.topic).map((q) => q.id),
  }))
  // [estudante, turma, acertos de cada fase em ordem (1 certo, 0 errado), dias atrás de cada fase]
  const plays: Array<[string, string, string[], number[]]> = [
    ['u-carla', cid, ['111111', '1111'], [3, 0]],
    ['u-bruno', cid, ['101101', '10'], [2, 1]],
    ['u-davi', cid, ['110111', '1101101'], [1, 0]],
    ['u-joao', c1, ['111011', '11111'], [2, 0]],
    ['u-lia', c1, ['100110'], [1]],
  ]
  const oanswers: Store['oanswers'] = []
  for (const [student, klass, hits, daysAgo] of plays) {
    hits.forEach((pattern, ri) => {
      let combo = 0
      ;[...pattern].forEach((h, qi) => {
        const qid = rounds[ri].question_ids[qi]
        const q = QUESTION_BY_ID.get(qid)!
        const correct = h === '1'
        const points = olympiadPoints(correct, combo)
        combo = correct ? combo + 1 : 0
        oanswers.push({
          round_id: rounds[ri].id, student_id: student, class_id: klass, question_id: qid,
          choice: correct ? q.answer : (q.answer + 1) % q.options.length, correct, points,
          answered_at: ago(daysAgo[ri] * 24 + 1 + qi * 0.05),
        })
      })
    })
  }
  const consent = (show: boolean, minor = false): Consent => ({
    terms_version: TERMS_VERSION, accepted_at: ago(24 * 5), minor, guardian_name: minor ? 'Rosa Mendes' : null, show_in_ranking: show,
  })
  return {
    ...lessonSeed,
    ...campaignSeed(),
    consents: { 'u-carla': consent(true, true), 'u-bruno': consent(true), 'u-davi': consent(false), 'u-joao': consent(true), 'u-lia': consent(true, true) },
    olympiads: [
      {
        id: 'o-1', title: 'Olimpíada de Química Orgânica', description: 'Três fases, uma por semana. Cada acerto vale 100 pontos e acertos seguidos dão bônus.',
        starts_at: ago(24 * 5), ends_at: ahead(24 * 14), created_by: 'u-prof', code: 'orgq2026',
      },
    ],
    organizers: [{ olympiad_id: 'o-1', user_id: 'u-prof' }],
    oclasses: [
      { olympiad_id: 'o-1', class_id: cid, added_at: ago(24 * 5) },
      { olympiad_id: 'o-1', class_id: c1, added_at: ago(24 * 5) },
    ],
    rounds,
    oanswers,
    quizzes: [
      { id: 'q-1', class_id: cid, title: 'Revisão relâmpago: orgânica', questions: DEMO_QUIZ, created_at: ago(26), updated_at: ago(26) },
    ],
    qsessions: [],
    qplayers: [],
    qanswers: [],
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
      {
        id: c1,
        name: 'Química I',
        section: 'Técnico em Edificações · 1º ano',
        description: 'Introdução à Química Orgânica.',
        code: 'org2026',
        owner_id: 'u-prof',
        students_can_post: true,
        archived: false,
        created_at: ago(24 * 15),
      },
    ],
    members: [
      { class_id: c1, user_id: 'u-prof', role: 'teacher', joined_at: ago(24 * 15) },
      { class_id: c1, user_id: 'u-joao', role: 'student', joined_at: ago(24 * 14) },
      { class_id: c1, user_id: 'u-lia', role: 'student', joined_at: ago(24 * 14) },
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

/* Quiz: regras como em answer_quiz, e colegas fictícios que entram e respondem sozinhos. */
const session = (id: string) => {
  const x = store.qsessions.find((s) => s.id === id)
  if (!x) throw new Error('Partida não encontrada.')
  return x
}
const addPlayer = (sid: string, uid: string) => {
  if (!store.qplayers.some((p) => p.session_id === sid && p.student_id === uid)) {
    store.qplayers.push({ session_id: sid, student_id: uid, joined_at: new Date().toISOString() })
  }
}
function answer(sid: string, uid: string, q: number, choice: number) {
  const x = session(sid)
  if (x.status !== 'question' || x.current !== q) throw new Error('Esta pergunta já foi encerrada.')
  const item = x.questions[q]
  const limit = item.seconds * 1000
  const elapsed = Math.max(0, Date.now() - Date.parse(x.started_at!))
  if (elapsed > limit + 2000) throw new Error('O tempo acabou.')
  if (!(choice >= 0 && choice < item.options.length)) throw new Error('Alternativa inválida.')
  if (store.qanswers.some((a) => a.session_id === sid && a.student_id === uid && a.question === q)) throw new Error('Você já respondeu esta pergunta.')
  const correct = choice === item.answer
  let streak = 0
  for (let k = q - 1; k >= 0 && store.qanswers.some((a) => a.session_id === sid && a.student_id === uid && a.question === k && a.correct); k--) streak++
  addPlayer(sid, uid)
  const ms = Math.min(elapsed, limit)
  store.qanswers.push({ session_id: sid, student_id: uid, question: q, choice, correct, points: pointsFor(correct, ms, limit, streak), ms })
}
const BOTS = [
  { id: 'u-carla', skill: 0.9, speed: 0.25 },
  { id: 'u-bruno', skill: 0.55, speed: 0.45 },
  { id: 'u-davi', skill: 0.7, speed: 0.6 },
]
const bots = {
  join(sid: string) {
    BOTS.forEach((b, i) => setTimeout(() => store.qsessions.find((s) => s.id === sid)?.status === 'lobby' && addPlayer(sid, b.id), 1500 + i * 1700))
  },
  answer(sid: string, q: number) {
    const item = session(sid).questions[q]
    for (const b of BOTS) {
      if (!store.qplayers.some((p) => p.session_id === sid && p.student_id === b.id)) continue
      const delay = item.seconds * 1000 * (b.speed * (0.5 + Math.random() * 0.6))
      const right = Math.random() < b.skill
      const wrong = (item.answer + 1 + Math.floor(Math.random() * (item.options.length - 1))) % item.options.length
      setTimeout(() => {
        try {
          answer(sid, b.id, q, right ? item.answer : wrong)
        } catch {
          // a pergunta já fechou
        }
      }, delay)
    }
  },
}

/* Olimpíadas: as mesmas regras de acesso da migração 0007. */
const oly = {
  organizer: (oid: string, uid: string) => store.organizers.some((x) => x.olympiad_id === oid && x.user_id === uid),
  inside: (oid: string, uid: string) =>
    oly.organizer(oid, uid) ||
    store.oclasses.some((x) => x.olympiad_id === oid && store.members.some((m) => m.class_id === x.class_id && m.user_id === uid)),
  studentClass: (oid: string, uid: string) =>
    store.oclasses
      .filter((x) => x.olympiad_id === oid)
      .sort((a, b) => a.added_at.localeCompare(b.added_at) || a.class_id.localeCompare(b.class_id))
      .find((x) => store.members.some((m) => m.class_id === x.class_id && m.user_id === uid && m.role === 'student'))?.class_id,
  teaches: (oid: string, viewer: string, uid: string) =>
    store.oclasses.some(
      (x) =>
        x.olympiad_id === oid &&
        store.members.some((m) => m.class_id === x.class_id && m.user_id === viewer && m.role === 'teacher') &&
        store.members.some((m) => m.class_id === x.class_id && m.user_id === uid),
    ),
  visible: (oid: string, uid: string, viewer: string) => uid === viewer || oly.teaches(oid, viewer, uid) || Boolean(store.consents[uid]?.show_in_ranking),
  streak: (oid: string, uid: string) => {
    const rids = new Set(store.rounds.filter((r) => r.olympiad_id === oid).map((r) => r.id))
    return streakFrom(
      store.oanswers.filter((a) => a.student_id === uid && rids.has(a.round_id)).map((a) => localDay(a.answered_at)),
      localDay(Date.now()),
    )
  },
}

/* Campanhas: as mesmas regras de acesso da migração 0008. */
const camp = {
  organizer: (cid: string, uid: string) => store.corganizers.some((x) => x.campaign_id === cid && x.user_id === uid),
  inside: (cid: string, uid: string) =>
    camp.organizer(cid, uid) ||
    store.cclasses.some((x) => x.campaign_id === cid && store.members.some((m) => m.class_id === x.class_id && m.user_id === uid)),
  studentClass: (cid: string, uid: string) =>
    store.cclasses
      .filter((x) => x.campaign_id === cid)
      .sort((a, b) => a.added_at.localeCompare(b.added_at) || a.class_id.localeCompare(b.class_id))
      .find((x) => store.members.some((m) => m.class_id === x.class_id && m.user_id === uid && m.role === 'student'))?.class_id,
  students: (cid: string) => {
    const out = new Map<string, string>()
    for (const x of store.cclasses.filter((k) => k.campaign_id === cid).sort((a, b) => a.added_at.localeCompare(b.added_at))) {
      for (const m of store.members.filter((k) => k.class_id === x.class_id && k.role === 'student')) if (!out.has(m.user_id)) out.set(m.user_id, x.class_id)
    }
    return out
  },
  minutes: (a: { starts_at: string; ends_at: string }) => Math.round((Date.parse(a.ends_at) - Date.parse(a.starts_at)) / 60_000),
}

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

    async quizzes(classId) {
      requireTeacher(classId)
      await wait()
      return store.quizzes.filter((q) => q.class_id === classId).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    },

    async quizSessions(classId) {
      requireTeacher(classId)
      return store.qsessions
        .filter((x) => x.class_id === classId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(({ id, quiz_id, class_id, title, status, created_at, finished_at }) => ({ id, quiz_id, class_id, title, status, created_at, finished_at }))
    },

    async saveQuiz(classId, id, title, questions) {
      requireTeacher(classId)
      await wait()
      if (!title.trim()) throw new Error('Dê um título ao quiz.')
      if (!questions.length) throw new Error('Inclua pelo menos uma pergunta.')
      const now = new Date().toISOString()
      if (id) {
        Object.assign(store.quizzes.find((q) => q.id === id)!, { title: title.trim(), questions, updated_at: now })
        return id
      }
      const nid = newId('q')
      store.quizzes.push({ id: nid, class_id: classId, title: title.trim(), questions, created_at: now, updated_at: now })
      return nid
    },

    async deleteQuiz(id) {
      const q = store.quizzes.find((x) => x.id === id)!
      requireTeacher(q.class_id)
      store.quizzes = store.quizzes.filter((x) => x.id !== id)
      const gone = new Set(store.qsessions.filter((x) => x.quiz_id === id).map((x) => x.id))
      store.qsessions = store.qsessions.filter((x) => !gone.has(x.id))
    },

    async liveQuiz(classId) {
      if (!roleIn(classId)) return null
      const live = store.qsessions.find((x) => x.class_id === classId && x.status !== 'finished')
      return live ? { id: live.id, title: live.title, status: live.status } : null
    },

    async startQuiz(quizId) {
      const q = store.quizzes.find((x) => x.id === quizId)!
      requireTeacher(q.class_id)
      await wait()
      const now = new Date().toISOString()
      for (const x of store.qsessions) if (x.class_id === q.class_id && x.status !== 'finished') Object.assign(x, { status: 'finished', finished_at: now })
      const id = newId('qs')
      store.qsessions.push({
        id, quiz_id: q.id, class_id: q.class_id, title: q.title, questions: structuredClone(q.questions),
        status: 'lobby', current: -1, started_at: null, created_at: now, finished_at: null,
      })
      bots.join(id)
      return id
    },

    async quizControl(sessionId, action) {
      const x = session(sessionId)
      requireTeacher(x.class_id)
      if (x.status === 'finished') throw new Error('Esta partida já terminou.')
      if (action === 'next') {
        if (x.current + 1 >= x.questions.length) Object.assign(x, { status: 'finished', finished_at: new Date().toISOString() })
        else {
          Object.assign(x, { status: 'question', current: x.current + 1, started_at: new Date().toISOString() })
          bots.answer(x.id, x.current)
        }
      } else if (action === 'reveal') {
        if (x.status === 'question') x.status = 'reveal'
      } else Object.assign(x, { status: 'finished', finished_at: new Date().toISOString() })
    },

    async joinQuiz(sessionId) {
      const x = session(sessionId)
      if (roleIn(x.class_id) !== 'student') throw new Error('Só estudantes da turma jogam o quiz.')
      if (x.status === 'finished') throw new Error('Esta partida já terminou.')
      addPlayer(x.id, me())
    },

    async answerQuiz(sessionId, q, choice) {
      await wait()
      answer(sessionId, me(), q, choice)
    },

    async quizState(sessionId): Promise<QuizState> {
      const x = session(sessionId)
      const role = roleIn(x.class_id)
      if (!role) throw new Error('Você não participa desta turma.')
      const teacher = role === 'teacher'
      const item = x.current >= 0 ? x.questions[x.current] : undefined
      const name = (id: string) => shortName(DEMO_USERS.find((u) => u.id === id)!.full_name)
      const players = store.qplayers.filter((p) => p.session_id === x.id)
      const answers = store.qanswers.filter((a) => a.session_id === x.id)
      const totals = players
        .map((p) => ({ id: p.student_id, name: name(p.student_id), score: answers.filter((a) => a.student_id === p.student_id).reduce((t, a) => t + a.points, 0) }))
        .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
      const board =
        x.status === 'reveal' || x.status === 'finished'
          ? totals.slice(0, teacher && x.status === 'finished' ? 200 : 5).map((t) => ({ name: t.name, score: t.score, me: t.id === me() }))
          : null
      const myScore = totals.find((t) => t.id === me())?.score ?? 0
      const mine = answers.find((a) => a.student_id === me() && a.question === x.current)
      let streak = 0
      for (let k = x.status === 'question' && !mine ? x.current - 1 : x.current; k >= 0; k--) {
        if (!answers.some((a) => a.student_id === me() && a.question === k && a.correct)) break
        streak++
      }
      return {
        id: x.id, class_id: x.class_id, title: x.title, status: x.status, current: x.current, total: x.questions.length,
        started_at: x.started_at, now: new Date().toISOString(), seconds: item?.seconds ?? null,
        question: item && (x.status === 'question' || x.status === 'reveal') ? { prompt: item.prompt, options: item.options } : null,
        players: players.length,
        answered: answers.filter((a) => a.question === x.current).length,
        names: x.status === 'lobby' ? players.map((p) => name(p.student_id)) : null,
        reveal: x.status === 'reveal' && item ? { answer: item.answer, counts: item.options.map((_, i) => answers.filter((a) => a.question === x.current && a.choice === i).length) } : null,
        leaderboard: board,
        me: teacher
          ? null
          : {
              joined: players.some((p) => p.student_id === me()),
              choice: mine?.choice ?? null,
              correct: x.status === 'reveal' ? (mine?.correct ?? false) : null,
              points: x.status === 'reveal' ? (mine?.points ?? 0) : null,
              score: myScore,
              rank: 1 + totals.filter((t) => t.score > myScore).length,
              streak,
            },
      }
    },

    async myConsent() {
      const c = store.consents[me()]
      return c && c.terms_version === TERMS_VERSION ? c : null
    },

    async acceptTerms(minor, guardianName, showInRanking) {
      await wait()
      const guardian = guardianName.trim().replace(/\s+/g, ' ')
      if (minor && !/\s/.test(guardian)) throw new Error('Informe o nome completo do responsável.')
      store.consents[me()] = {
        terms_version: TERMS_VERSION, accepted_at: new Date().toISOString(), minor,
        guardian_name: minor ? guardian : null, show_in_ranking: showInRanking,
      }
    },

    async setRankingVisibility(show) {
      const c = store.consents[me()]
      if (!c) throw new Error('Aceite o termo de uso primeiro.')
      c.show_in_ranking = show
    },

    async myOlympiads() {
      await wait()
      return store.olympiads
        .filter((o) => oly.inside(o.id, me()))
        .sort((a, b) => b.ends_at.localeCompare(a.ends_at))
        .map((o) => ({
          id: o.id, title: o.title, description: o.description, starts_at: o.starts_at, ends_at: o.ends_at,
          organizer: oly.organizer(o.id, me()),
          classes: store.oclasses.filter((x) => x.olympiad_id === o.id).length,
          rounds: store.rounds.filter((r) => r.olympiad_id === o.id).length,
        }))
    },

    async createOlympiad(o, classIds) {
      await wait()
      if (!classIds.length) throw new Error('Escolha pelo menos uma turma.')
      for (const c of classIds) requireTeacher(c)
      if (!o.title.trim()) throw new Error('Dê um título à olimpíada.')
      if (Date.parse(o.ends_at) <= Date.parse(o.starts_at)) throw new Error('O fim precisa ser depois do início.')
      const id = newId('o')
      store.olympiads.push({ id, ...o, title: o.title.trim(), created_by: me(), code: Math.random().toString(36).slice(2, 10) })
      store.organizers.push({ olympiad_id: id, user_id: me() })
      for (const c of classIds) store.oclasses.push({ olympiad_id: id, class_id: c, added_at: new Date().toISOString() })
      return id
    },

    async updateOlympiad(id, o) {
      if (!oly.organizer(id, me())) throw new Error('Só organizadores alteram a olimpíada.')
      if (Date.parse(o.ends_at) <= Date.parse(o.starts_at)) throw new Error('O fim precisa ser depois do início.')
      Object.assign(store.olympiads.find((x) => x.id === id)!, { ...o, title: o.title.trim() })
    },

    async deleteOlympiad(id) {
      const o = store.olympiads.find((x) => x.id === id)!
      if (o.created_by !== me()) throw new Error('Só quem criou a olimpíada pode apagá-la.')
      const rids = new Set(store.rounds.filter((r) => r.olympiad_id === id).map((r) => r.id))
      store.olympiads = store.olympiads.filter((x) => x.id !== id)
      store.rounds = store.rounds.filter((r) => !rids.has(r.id))
      store.oanswers = store.oanswers.filter((a) => !rids.has(a.round_id))
      store.oclasses = store.oclasses.filter((x) => x.olympiad_id !== id)
      store.organizers = store.organizers.filter((x) => x.olympiad_id !== id)
    },

    async joinOlympiad(code) {
      await wait()
      if (!store.members.some((m) => m.user_id === me() && m.role === 'teacher')) throw new Error('Só professores organizam olimpíadas.')
      const o = store.olympiads.find((x) => x.code === code.trim().toLowerCase())
      if (!o) throw new Error('Nenhuma olimpíada com esse código.')
      if (!oly.organizer(o.id, me())) store.organizers.push({ olympiad_id: o.id, user_id: me() })
      return o.id
    },

    async setOlympiadClass(olympiadId, classId, included) {
      if (!oly.organizer(olympiadId, me())) throw new Error('Só organizadores incluem turmas.')
      requireTeacher(classId)
      store.oclasses = store.oclasses.filter((x) => !(x.olympiad_id === olympiadId && x.class_id === classId))
      if (included) store.oclasses.push({ olympiad_id: olympiadId, class_id: classId, added_at: new Date().toISOString() })
    },

    async olympiad(id) {
      await wait()
      const o = store.olympiads.find((x) => x.id === id)
      if (!o || !oly.inside(id, me())) throw new Error('Você não participa desta olimpíada.')
      const org = oly.organizer(id, me())
      const now = Date.now()
      const mine = store.oanswers.filter((a) => a.student_id === me())
      const rounds: OlympiadRound[] = store.rounds
        .filter((r) => r.olympiad_id === id)
        .sort((a, b) => a.position - b.position)
        .map((r) => {
          const my = mine.filter((a) => a.round_id === r.id)
          return {
            id: r.id, title: r.title, position: r.position, opens_at: r.opens_at, closes_at: r.closes_at, total: r.question_ids.length,
            question_ids: org || now >= Date.parse(r.opens_at) ? r.question_ids : null,
            answered: my.length, correct: my.filter((a) => a.correct).length, points: my.reduce((t, a) => t + a.points, 0),
            players: org ? new Set(store.oanswers.filter((a) => a.round_id === r.id).map((a) => a.student_id)).size : null,
          }
        })
      const rids = new Set(rounds.map((r) => r.id))
      return {
        id: o.id, title: o.title, description: o.description, starts_at: o.starts_at, ends_at: o.ends_at, now: new Date().toISOString(),
        organizer: org, creator: o.created_by === me(), code: org ? o.code : null,
        organizers: store.organizers.filter((x) => x.olympiad_id === id).map((x) => displayName(DEMO_USERS.find((u) => u.id === x.user_id)!.full_name)),
        classes: store.oclasses
          .filter((x) => x.olympiad_id === id)
          .map((x) => {
            const c = store.classes.find((k) => k.id === x.class_id)!
            return { id: c.id, name: c.name, section: c.section, mine: roleIn(c.id) === 'teacher' }
          })
          .sort((a, b) => a.name.localeCompare(b.name)),
        rounds,
        me: {
          student: Boolean(oly.studentClass(id, me())),
          consent: Boolean(store.consents[me()]),
          show_in_ranking: store.consents[me()]?.show_in_ranking ?? false,
          points: mine.filter((a) => rids.has(a.round_id)).reduce((t, a) => t + a.points, 0),
          streak: oly.streak(id, me()),
        },
      }
    },

    async saveRound(olympiadId, roundId, r, key) {
      await wait()
      const o = store.olympiads.find((x) => x.id === olympiadId)!
      if (!oly.organizer(olympiadId, me())) throw new Error('Só organizadores montam as fases.')
      if (!r.title.trim()) throw new Error('Dê um título à fase.')
      if (Date.parse(r.closes_at) <= Date.parse(r.opens_at)) throw new Error('A fase precisa fechar depois de abrir.')
      if (Date.parse(r.opens_at) < Date.parse(o.starts_at) || Date.parse(r.closes_at) > Date.parse(o.ends_at)) {
        throw new Error('As datas da fase precisam ficar dentro das datas da olimpíada.')
      }
      if (!r.question_ids.length || r.question_ids.length > 30) throw new Error('Escolha de 1 a 30 questões, sem repetir.')
      if (r.question_ids.some((q) => key[q] === undefined)) throw new Error('Falta a resposta certa de uma das questões.')
      if (roundId) {
        const old = store.rounds.find((x) => x.id === roundId)!
        if (old.question_ids.join() !== r.question_ids.join() && store.oanswers.some((a) => a.round_id === roundId)) {
          throw new Error('Esta fase já tem respostas: dá para mudar o título e as datas, mas não as questões.')
        }
        Object.assign(old, { ...r, title: r.title.trim() })
        return roundId
      }
      const id = newId('r')
      const position = Math.max(0, ...store.rounds.filter((x) => x.olympiad_id === olympiadId).map((x) => x.position)) + 1
      store.rounds.push({ id, olympiad_id: olympiadId, position, ...r, title: r.title.trim() })
      return id
    },

    async deleteRound(roundId) {
      const r = store.rounds.find((x) => x.id === roundId)!
      if (!oly.organizer(r.olympiad_id, me())) throw new Error('Só organizadores apagam fases.')
      store.rounds = store.rounds.filter((x) => x.id !== roundId)
      store.oanswers = store.oanswers.filter((a) => a.round_id !== roundId)
    },

    async myRoundAnswers(roundId) {
      return store.oanswers
        .filter((a) => a.round_id === roundId && a.student_id === me())
        .map(({ question_id, choice, correct, points }) => ({ question_id, choice, correct, points }))
    },

    async answerOlympiad(roundId, questionId, choice) {
      await wait()
      const r = store.rounds.find((x) => x.id === roundId)!
      const klass = oly.studentClass(r.olympiad_id, me())
      if (!klass) throw new Error('Só estudantes das turmas participantes jogam a olimpíada.')
      if (!store.consents[me()]) throw new Error('Aceite o termo de uso para participar.')
      const now = Date.now()
      if (now < Date.parse(r.opens_at) || now > Date.parse(r.closes_at)) throw new Error('Esta fase não está aberta.')
      if (!r.question_ids.includes(questionId)) throw new Error('Esta questão não é desta fase.')
      if (store.oanswers.some((a) => a.round_id === roundId && a.student_id === me() && a.question_id === questionId)) {
        throw new Error('Você já respondeu esta questão.')
      }
      const answer = QUESTION_BY_ID.get(questionId)!.answer
      const correct = choice === answer
      let combo = 0
      if (correct) {
        const prev = store.oanswers.filter((a) => a.round_id === roundId && a.student_id === me()).sort((a, b) => b.answered_at.localeCompare(a.answered_at))
        for (const a of prev) {
          if (!a.correct) break
          combo++
        }
      }
      const points = olympiadPoints(correct, combo)
      store.oanswers.push({ round_id: roundId, student_id: me(), class_id: klass, question_id: questionId, choice, correct, points, answered_at: new Date().toISOString() })
      return { correct, answer, points, combo: correct ? combo + 1 : 0 }
    },

    async olympiadBoard(olympiadId): Promise<OlympiadBoard> {
      await wait()
      if (!oly.inside(olympiadId, me())) throw new Error('Você não participa desta olimpíada.')
      const rids = new Set(store.rounds.filter((r) => r.olympiad_id === olympiadId).map((r) => r.id))
      const answers = store.oanswers.filter((a) => rids.has(a.round_id))
      const ids = [...new Set(answers.map((a) => a.student_id))]
      const className = (cid: string | undefined) => store.classes.find((c) => c.id === cid)?.name ?? null
      const students = ids
        .filter((id) => oly.visible(olympiadId, id, me()))
        .map((id) => {
          const mine = answers.filter((a) => a.student_id === id)
          return {
            name: displayName(DEMO_USERS.find((u) => u.id === id)!.full_name),
            class: className(oly.studentClass(olympiadId, id)),
            points: mine.reduce((t, a) => t + a.points, 0),
            correct: mine.filter((a) => a.correct).length,
            answered: mine.length,
            streak: oly.streak(olympiadId, id),
            me: id === me(),
            private: !store.consents[id]?.show_in_ranking,
          }
        })
        .sort((a, b) => b.points - a.points || b.correct - a.correct || a.name.localeCompare(b.name))
      const classes = store.oclasses
        .filter((x) => x.olympiad_id === olympiadId)
        .map((x) => {
          const c = store.classes.find((k) => k.id === x.class_id)!
          const mine = answers.filter((a) => a.class_id === c.id)
          const players = new Set(mine.map((a) => a.student_id)).size
          const points = mine.reduce((t, a) => t + a.points, 0)
          return { name: c.name, section: c.section, players, points, average: players ? Math.round(points / players) : 0 }
        })
        .sort((a, b) => b.average - a.average || a.name.localeCompare(b.name))
      return { students, classes }
    },

    async olympiadFeed(olympiadId): Promise<OlympiadEvent[]> {
      await wait()
      if (!oly.inside(olympiadId, me())) throw new Error('Você não participa desta olimpíada.')
      const events: OlympiadEvent[] = []
      for (const r of store.rounds.filter((x) => x.olympiad_id === olympiadId)) {
        const byStudent = new Map<string, typeof store.oanswers>()
        for (const a of store.oanswers.filter((x) => x.round_id === r.id)) byStudent.set(a.student_id, [...(byStudent.get(a.student_id) ?? []), a])
        for (const [id, list] of byStudent) {
          if (list.length !== r.question_ids.length || !oly.visible(olympiadId, id, me())) continue
          events.push({
            name: displayName(DEMO_USERS.find((u) => u.id === id)!.full_name),
            class: store.classes.find((c) => c.id === oly.studentClass(olympiadId, id))?.name ?? null,
            round: r.title, correct: list.filter((a) => a.correct).length, total: r.question_ids.length,
            points: list.reduce((t, a) => t + a.points, 0), at: list.map((a) => a.answered_at).sort().at(-1)!, me: id === me(),
          })
        }
      }
      return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 60)
    },

    async myCampaigns() {
      await wait()
      return store.campaigns
        .filter((c) => camp.inside(c.id, me()))
        .sort((a, b) => b.ends_on.localeCompare(a.ends_on))
        .map((c) => ({
          id: c.id, title: c.title, description: c.description, place: c.place, starts_on: c.starts_on, ends_on: c.ends_on,
          organizer: camp.organizer(c.id, me()),
          classes: store.cclasses.filter((x) => x.campaign_id === c.id).length,
          activities: store.activities.filter((a) => a.campaign_id === c.id).length,
        }))
    },

    async createCampaign(c, classIds) {
      await wait()
      if (!classIds.length) throw new Error('Escolha pelo menos uma turma.')
      for (const k of classIds) requireTeacher(k)
      if (!c.title.trim()) throw new Error('Dê um título à campanha.')
      if (c.ends_on < c.starts_on) throw new Error('O último dia precisa ser igual ou depois do primeiro.')
      const id = newId('k')
      store.campaigns.push({ id, ...c, title: c.title.trim(), created_by: me(), code: Math.random().toString(36).slice(2, 10) })
      store.corganizers.push({ campaign_id: id, user_id: me() })
      for (const k of classIds) store.cclasses.push({ campaign_id: id, class_id: k, added_at: new Date().toISOString() })
      return id
    },

    async updateCampaign(id, c) {
      if (!camp.organizer(id, me())) throw new Error('Só organizadores alteram a campanha.')
      if (c.ends_on < c.starts_on) throw new Error('O último dia precisa ser igual ou depois do primeiro.')
      if (store.activities.some((a) => a.campaign_id === id && (localDay(a.starts_at) < c.starts_on || localDay(a.starts_at) > c.ends_on)))
        throw new Error('Há atividades fora desses dias. Mude ou apague essas atividades antes.')
      Object.assign(store.campaigns.find((x) => x.id === id)!, { ...c, title: c.title.trim() })
    },

    async deleteCampaign(id) {
      const c = store.campaigns.find((x) => x.id === id)!
      if (c.created_by !== me()) throw new Error('Só quem criou a campanha pode apagá-la.')
      const aids = new Set(store.activities.filter((a) => a.campaign_id === id).map((a) => a.id))
      store.campaigns = store.campaigns.filter((x) => x.id !== id)
      store.activities = store.activities.filter((a) => !aids.has(a.id))
      store.csignups = store.csignups.filter((s) => !aids.has(s.activity_id))
      store.cclasses = store.cclasses.filter((x) => x.campaign_id !== id)
      store.corganizers = store.corganizers.filter((x) => x.campaign_id !== id)
    },

    async joinCampaign(code) {
      await wait()
      if (!store.members.some((m) => m.user_id === me() && m.role === 'teacher')) throw new Error('Só professores organizam campanhas.')
      const c = store.campaigns.find((x) => x.code === code.trim().toLowerCase())
      if (!c) throw new Error('Nenhuma campanha com esse código.')
      if (!camp.organizer(c.id, me())) store.corganizers.push({ campaign_id: c.id, user_id: me() })
      return c.id
    },

    async setCampaignClass(campaignId, classId, included) {
      if (!camp.organizer(campaignId, me())) throw new Error('Só organizadores incluem turmas.')
      requireTeacher(classId)
      store.cclasses = store.cclasses.filter((x) => !(x.campaign_id === campaignId && x.class_id === classId))
      if (included) store.cclasses.push({ campaign_id: campaignId, class_id: classId, added_at: new Date().toISOString() })
    },

    async campaign(id) {
      await wait()
      const c = store.campaigns.find((x) => x.id === id)
      if (!c || !camp.inside(id, me())) throw new Error('Você não participa desta campanha.')
      const org = camp.organizer(id, me())
      const activities: CampaignActivity[] = store.activities
        .filter((a) => a.campaign_id === id)
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.title.localeCompare(b.title))
        .map((a) => {
          const list = store.csignups.filter((s) => s.activity_id === a.id)
          const mine = list.find((s) => s.student_id === me())
          return {
            id: a.id, kind: a.kind, title: a.title, description: a.description, speaker: a.speaker, place: a.place,
            starts_at: a.starts_at, ends_at: a.ends_at, capacity: a.capacity,
            taken: list.filter((s) => !s.walk_in).length,
            signed: Boolean(mine && !mine.walk_in),
            attended: Boolean(mine?.attended),
            present: org ? list.filter((s) => s.attended).length : null,
          }
        })
      return {
        id: c.id, title: c.title, description: c.description, place: c.place, starts_on: c.starts_on, ends_on: c.ends_on,
        now: new Date().toISOString(), organizer: org, creator: c.created_by === me(), code: org ? c.code : null,
        organizers: store.corganizers.filter((x) => x.campaign_id === id).map((x) => displayName(DEMO_USERS.find((u) => u.id === x.user_id)!.full_name)),
        classes: store.cclasses
          .filter((x) => x.campaign_id === id)
          .map((x) => {
            const k = store.classes.find((y) => y.id === x.class_id)!
            return { id: k.id, name: k.name, section: k.section, mine: roleIn(k.id) === 'teacher' }
          })
          .sort((a, b) => a.name.localeCompare(b.name)),
        activities,
        me: {
          student: Boolean(camp.studentClass(id, me())),
          minutes: activities.filter((a) => a.attended).reduce((t, a) => t + camp.minutes(a), 0),
        },
      }
    },

    async saveActivity(campaignId, activityId, a) {
      await wait()
      const c = store.campaigns.find((x) => x.id === campaignId)!
      if (!camp.organizer(campaignId, me())) throw new Error('Só organizadores montam a programação.')
      if (!a.title.trim()) throw new Error('Dê um título à atividade.')
      if (Date.parse(a.ends_at) <= Date.parse(a.starts_at)) throw new Error('O fim da atividade precisa ser depois do início.')
      if (camp.minutes(a) > 12 * 60) throw new Error('Uma atividade dura no máximo 12 horas.')
      const day = localDay(a.starts_at)
      if (day < c.starts_on || day > c.ends_on) throw new Error('A atividade precisa cair entre o primeiro e o último dia da campanha.')
      if (a.capacity !== null && !(a.capacity >= 1 && a.capacity <= 2000)) throw new Error('As vagas vão de 1 a 2000 (ou deixe sem limite).')
      const data = { ...a, title: a.title.trim() }
      if (!activityId) {
        const id = newId('ka')
        store.activities.push({ id, campaign_id: campaignId, ...data })
        return id
      }
      const taken = store.csignups.filter((s) => s.activity_id === activityId && !s.walk_in).length
      if (a.capacity !== null && a.capacity < taken) throw new Error(`Já há ${taken} inscritos: as vagas não podem ficar abaixo disso.`)
      Object.assign(store.activities.find((x) => x.id === activityId)!, data)
      return activityId
    },

    async deleteActivity(activityId) {
      const a = store.activities.find((x) => x.id === activityId)!
      if (!camp.organizer(a.campaign_id, me())) throw new Error('Só organizadores apagam atividades.')
      store.activities = store.activities.filter((x) => x.id !== activityId)
      store.csignups = store.csignups.filter((s) => s.activity_id !== activityId)
    },

    async signUpActivity(activityId, signed) {
      await wait()
      const a = store.activities.find((x) => x.id === activityId)
      if (!a || !camp.inside(a.campaign_id, me())) throw new Error('Você não participa desta campanha.')
      if (!camp.studentClass(a.campaign_id, me())) throw new Error('Só estudantes das turmas participantes se inscrevem.')
      if (Date.now() >= Date.parse(a.starts_at)) throw new Error('A atividade já começou: a inscrição fechou.')
      const has = store.csignups.some((s) => s.activity_id === activityId && s.student_id === me())
      if (!signed) {
        store.csignups = store.csignups.filter((s) => !(s.activity_id === activityId && s.student_id === me()))
        return
      }
      if (has) return
      if (a.capacity !== null && store.csignups.filter((s) => s.activity_id === activityId && !s.walk_in).length >= a.capacity)
        throw new Error('As vagas desta atividade acabaram.')
      const clash = store.csignups
        .filter((s) => s.student_id === me())
        .map((s) => store.activities.find((x) => x.id === s.activity_id)!)
        .find((b) => b.campaign_id === a.campaign_id && b.id !== a.id && b.starts_at < a.ends_at && a.starts_at < b.ends_at)
      if (clash) throw new Error(`Você já está inscrito em "${clash.title}" nesse horário.`)
      store.csignups.push({ activity_id: activityId, student_id: me(), walk_in: false, attended: false })
    },

    async attendance(activityId): Promise<AttendanceRow[]> {
      await wait()
      const a = store.activities.find((x) => x.id === activityId)!
      if (!camp.organizer(a.campaign_id, me())) throw new Error('Só organizadores fazem a chamada.')
      return [...camp.students(a.campaign_id)]
        .map(([uid, cid]) => {
          const s = store.csignups.find((x) => x.activity_id === activityId && x.student_id === uid)
          return {
            user_id: uid, name: DEMO_USERS.find((u) => u.id === uid)!.full_name, class: store.classes.find((k) => k.id === cid)!.name,
            signed: Boolean(s && !s.walk_in), attended: Boolean(s?.attended),
          }
        })
        .sort((x, y) => Number(y.signed) - Number(x.signed) || x.name.localeCompare(y.name))
    },

    async setAttendance(activityId, studentId, present) {
      const a = store.activities.find((x) => x.id === activityId)!
      if (!camp.organizer(a.campaign_id, me())) throw new Error('Só organizadores fazem a chamada.')
      if (Date.now() < Date.parse(a.starts_at) - 3_600_000) throw new Error('A chamada abre uma hora antes da atividade.')
      if (!camp.studentClass(a.campaign_id, studentId)) throw new Error('Essa pessoa não é estudante de uma turma participante.')
      const s = store.csignups.find((x) => x.activity_id === activityId && x.student_id === studentId)
      if (present) {
        if (s) s.attended = true
        else store.csignups.push({ activity_id: activityId, student_id: studentId, walk_in: true, attended: true })
      } else if (s?.walk_in) store.csignups = store.csignups.filter((x) => x !== s)
      else if (s) s.attended = false
    },

    async campaignReport(campaignId) {
      await wait()
      if (!camp.organizer(campaignId, me())) throw new Error('Só organizadores veem o relatório.')
      const acts = store.activities.filter((a) => a.campaign_id === campaignId)
      return [...camp.students(campaignId)]
        .map(([uid, cid]) => {
          const mine = store.csignups.filter((s) => s.student_id === uid && acts.some((a) => a.id === s.activity_id))
          const went = mine.filter((s) => s.attended).map((s) => acts.find((a) => a.id === s.activity_id)!)
          return {
            name: DEMO_USERS.find((u) => u.id === uid)!.full_name, class: store.classes.find((k) => k.id === cid)!.name,
            signed: mine.filter((s) => !s.walk_in).length, attended: went.length, minutes: went.reduce((t, a) => t + camp.minutes(a), 0),
          }
        })
        .sort((x, y) => x.class.localeCompare(y.class) || x.name.localeCompare(y.name))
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
