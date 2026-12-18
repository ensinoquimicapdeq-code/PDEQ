import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import { TERMS_VERSION } from '../olympiad/logic'
import type {
  Assignment,
  Attachment,
  ClassroomApi,
  ClassRoom,
  Consent,
  Lesson,
  LessonResults,
  OlympiadAnswer,
  OlympiadAnswerResult,
  OlympiadBoard,
  OlympiadDetail,
  OlympiadEvent,
  OlympiadSummary,
  AttendanceRow,
  CampaignDetail,
  CampaignReportRow,
  CampaignSummary,
  LiveQuiz,
  Quiz,
  QuizSession,
  QuizState,
  TeacherNotes,
  Comment,
  MyClass,
  Post,
  PostReaction,
  RosterEntry,
  Submission,
} from './types'

const PERSON = 'id, full_name, avatar_url'
/** Autor que saiu da turma (o perfil deixa de ser visível para os colegas). */
const gone = (id: string) => ({ id, full_name: 'Ex-participante', avatar_url: null })
const BUCKET = 'materiais'
/** Os mesmos tipos aceitos pelo bucket (migração 0002). */
const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  doc: 'application/msword',
  ppt: 'application/vnd.ms-powerpoint',
  xls: 'application/vnd.ms-excel',
  txt: 'text/plain',
  csv: 'text/csv',
}

/** Traduz erros do servidor para frases que a pessoa entende. */
function friendly(error: PostgrestError | { message: string }): Error {
  const msg = error.message ?? ''
  if (/JWT|not authenticated|Auth session missing/i.test(msg)) return new Error('Sua sessão expirou. Entre de novo.')
  if (/row-level security|permission denied/i.test(msg)) return new Error('Você não tem permissão para fazer isso nesta turma.')
  if (/duplicate key.*submissions/i.test(msg)) return new Error('Você já entregou esta atividade.')
  if (/lesson|submit_week_feedback/i.test(msg) && /does not exist|Could not find|schema cache/i.test(msg))
    return new Error('O servidor ainda não tem a avaliação das aulas. Quem administra o site precisa rodar a migração 0005 no Supabase.')
  if (/campaign|signup_activity|attendance|save_activity/i.test(msg) && /does not exist|Could not find|schema cache/i.test(msg))
    return new Error('O servidor ainda não tem as campanhas. Quem administra o site precisa rodar a migração 0008 no Supabase.')
  if (/olympiad|consent|accept_terms|ranking_visibility/i.test(msg) && /does not exist|Could not find|schema cache/i.test(msg))
    return new Error('O servidor ainda não tem as olimpíadas. Quem administra o site precisa rodar a migração 0007 no Supabase.')
  if (/quiz/i.test(msg) && /does not exist|Could not find|schema cache/i.test(msg))
    return new Error('O servidor ainda não tem o quiz ao vivo. Quem administra o site precisa rodar a migração 0006 no Supabase.')
  if (/create_task|grade_task|column .*(note|links|attachments|feedback|graded_at)/i.test(msg))
    return new Error('O servidor ainda não tem as tarefas com arquivo. Quem administra o site precisa rodar a migração 0004 no Supabase.')
  if (/Failed to fetch|NetworkError/i.test(msg)) return new Error('Sem conexão com o servidor. Confira a internet e tente de novo.')
  return new Error(msg || 'Algo deu errado. Tente de novo.')
}

function must<T>(res: { data: T; error: PostgrestError | null }): T {
  if (res.error) throw friendly(res.error)
  return res.data
}

export function createSupabaseApi(sb: SupabaseClient): ClassroomApi {
  const uid = async () => {
    const { data } = await sb.auth.getSession()
    const id = data.session?.user.id
    if (!id) throw new Error('Entre com sua conta para continuar.')
    return id
  }

  return {
    mode: 'supabase',

    async myClasses() {
      const me = await uid()
      const rows = must(
        await sb.from('class_members').select('role, class:classes(*)').eq('user_id', me),
      ) as unknown as Array<{ role: MyClass['role']; class: ClassRoom }>
      return rows
        .filter((r) => r.class)
        .map((r) => ({ ...r.class, role: r.role }))
        .sort((a, b) => Number(a.archived) - Number(b.archived) || b.created_at.localeCompare(a.created_at))
    },

    async createClass(name, section, description) {
      return must(
        await sb.rpc('create_class', { p_name: name, p_section: section, p_description: description }).single(),
      ) as ClassRoom
    },

    async joinClass(code) {
      return must(await sb.rpc('join_class', { p_code: code })) as string
    },

    async getClass(id) {
      const me = await uid()
      const cls = must(await sb.from('classes').select('*').eq('id', id).maybeSingle()) as ClassRoom | null
      if (!cls) return null
      const member = must(
        await sb.from('class_members').select('role').eq('class_id', id).eq('user_id', me).maybeSingle(),
      ) as { role: MyClass['role'] } | null
      return member ? { ...cls, role: member.role } : null
    },

    async updateClass(id, patch) {
      must(await sb.from('classes').update(patch).eq('id', id))
    },

    async regenerateCode(id) {
      return must(await sb.rpc('regenerate_class_code', { cid: id })) as string
    },

    async deleteClass(id) {
      must(await sb.from('classes').delete().eq('id', id))
    },

    async roster(classId) {
      return must(await sb.rpc('class_roster', { cid: classId })) as RosterEntry[]
    },

    async setRole(classId, userId, role) {
      must(await sb.from('class_members').update({ role }).eq('class_id', classId).eq('user_id', userId))
    },

    async removeMember(classId, userId) {
      must(await sb.from('class_members').delete().eq('class_id', classId).eq('user_id', userId))
    },

    async feed(classId) {
      const posts = must(
        await sb
          .from('posts')
          .select(`*, author:profiles!posts_author_id_fkey(${PERSON})`)
          .eq('class_id', classId)
          .order('created_at', { ascending: false })
          .limit(200),
      ) as unknown as Array<Post & { author_id: string }>
      // Quem saiu da turma deixa de ter o perfil visível: o post continua, com um nome genérico.
      for (const p of posts) p.author ??= gone(p.author_id)
      const ids = posts.map((p) => p.id)
      if (!ids.length) return { posts, comments: [], reactions: [] }
      const [comments, reactions] = await Promise.all([
        sb
          .from('comments')
          .select(`id, post_id, body, created_at, author_id, author:profiles!comments_author_id_fkey(${PERSON})`)
          .in('post_id', ids)
          .order('created_at'),
        sb.from('post_reactions').select('post_id, user_id, emoji').in('post_id', ids),
      ])
      const list = must(comments) as unknown as Array<Comment & { author_id: string }>
      for (const c of list) c.author ??= gone(c.author_id)
      return {
        posts,
        comments: list,
        reactions: must(reactions) as PostReaction[],
      }
    },

    async createPost(classId, post) {
      const me = await uid()
      must(await sb.from('posts').insert({ ...post, class_id: classId, author_id: me }))
    },

    async updatePost(postId, patch) {
      must(await sb.from('posts').update({ ...patch, edited_at: new Date().toISOString() }).eq('id', postId))
    },

    async deletePost(postId) {
      must(await sb.from('posts').delete().eq('id', postId))
    },

    async addComment(postId, body) {
      const me = await uid()
      must(await sb.from('comments').insert({ post_id: postId, author_id: me, body }))
    },

    async deleteComment(commentId) {
      must(await sb.from('comments').delete().eq('id', commentId))
    },

    async toggleReaction(postId, emoji, on) {
      const me = await uid()
      if (on) must(await sb.from('post_reactions').insert({ post_id: postId, user_id: me, emoji }))
      else must(await sb.from('post_reactions').delete().match({ post_id: postId, user_id: me, emoji }))
    },

    async uploadFile(classId, file, forDelivery) {
      const safe = file.name.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80)
      const folder = forDelivery ? `${classId}/entregas/${await uid()}` : classId
      const path = `${folder}/${crypto.randomUUID()}-${safe}`
      // Sem Office instalado (ou vindo do WhatsApp), o navegador manda .docx/.pptx sem tipo e o servidor recusa.
      const type = file.type || MIME_BY_EXT[file.name.split('.').pop()?.toLowerCase() ?? ''] || ''
      const body = type && type !== file.type ? new File([file], file.name, { type }) : file
      const { error } = await sb.storage.from(BUCKET).upload(path, body, { contentType: type || undefined, upsert: false })
      if (error) {
        if (/exceeded|too large|size/i.test(error.message)) throw new Error(`"${file.name}" passa de 20 MB.`)
        if (/mime|type/i.test(error.message)) throw new Error(`O tipo do arquivo "${file.name}" não é aceito.`)
        throw friendly(error)
      }
      return { path, name: file.name, size: file.size } satisfies Attachment
    },

    async fileUrl(path) {
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, 60 * 60)
      if (error) throw friendly(error)
      return data.signedUrl
    },

    async removeFiles(paths) {
      if (paths.length) await sb.storage.from(BUCKET).remove(paths)
    },

    subscribe(classId, onChange) {
      const channel = sb
        .channel(`turma-${classId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'posts', filter: `class_id=eq.${classId}` }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'post_reactions' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'submissions', filter: `class_id=eq.${classId}` }, onChange)
        .subscribe()
      return () => {
        void sb.removeChannel(channel)
      }
    },

    async assignments(classId) {
      return must(
        await sb.from('assignments').select('*').eq('class_id', classId).order('created_at', { ascending: false }),
      ) as Assignment[]
    },

    async createAssignment(classId, a, answerKey) {
      return must(
        await sb.rpc('create_assignment', {
          cid: classId,
          p_title: a.title,
          p_instructions: a.instructions,
          p_kind: a.kind,
          p_topic_ids: a.topic_ids,
          p_question_ids: a.question_ids,
          p_answers: answerKey,
          p_due_at: a.due_at,
          p_allow_late: a.allow_late,
        }),
      ) as string
    },

    async updateAssignment(id, patch) {
      must(await sb.from('assignments').update(patch).eq('id', id))
    },

    async deleteAssignment(id) {
      must(await sb.from('assignments').delete().eq('id', id))
    },

    async submissions(classId) {
      return must(await sb.from('submissions').select('*').eq('class_id', classId)) as Submission[]
    },

    async submit(assignmentId, answers) {
      const me = await uid()
      return must(
        await sb.from('submissions').insert({ assignment_id: assignmentId, student_id: me, answers }).select('*').single(),
      ) as Submission
    },

    async allowRetry(submissionId) {
      must(await sb.from('submissions').delete().eq('id', submissionId))
    },

    async createTask(classId, t) {
      return must(
        await sb.rpc('create_task', {
          cid: classId,
          p_title: t.title,
          p_instructions: t.instructions,
          p_topic_ids: t.topic_ids,
          p_links: t.links,
          p_attachments: t.attachments,
          p_due_at: t.due_at,
          p_allow_late: t.allow_late,
        }),
      ) as string
    },

    async submitTask(assignmentId, d) {
      const me = await uid()
      return must(
        await sb
          .from('submissions')
          .insert({ assignment_id: assignmentId, student_id: me, answers: [], note: d.note, links: d.links, attachments: d.attachments })
          .select('*')
          .single(),
      ) as Submission
    },

    async cancelTask(submissionId) {
      const rows = must(await sb.from('submissions').delete().eq('id', submissionId).select('id')) as unknown[]
      if (!rows.length) throw new Error('O professor já avaliou esta entrega; ela não pode mais ser desfeita.')
    },

    async gradeTask(submissionId, score, feedback) {
      must(await sb.rpc('grade_task', { sid: submissionId, p_score: score, p_feedback: feedback }))
    },

    async lessons(classId) {
      return must(await sb.from('lessons').select('*').eq('class_id', classId).order('held_on', { ascending: false })) as Lesson[]
    },

    async myLessonVotes(classId) {
      const rows = must(
        await sb.from('lesson_votes').select('lesson_id, lessons!inner(class_id)').eq('lessons.class_id', classId),
      ) as Array<{ lesson_id: string }>
      return rows.map((r) => r.lesson_id)
    },

    async createLesson(classId, title, heldOn) {
      return must(await sb.rpc('create_lesson', { cid: classId, p_title: title, p_held_on: heldOn }).single()) as Lesson
    },

    async deleteLesson(lessonId) {
      must(await sb.from('lessons').delete().eq('id', lessonId))
    },

    async rateLesson(lessonId, ratings, comment) {
      must(await sb.rpc('submit_lesson_feedback', { lid: lessonId, p_ratings: ratings, p_comment: comment }))
    },

    async rateWeek(classId, ratings, comment) {
      must(await sb.rpc('submit_week_feedback', { cid: classId, p_ratings: ratings, p_comment: comment }))
    },

    async lessonResults(lessonId) {
      return must(await sb.rpc('lesson_results', { lid: lessonId })) as LessonResults
    },

    async teacherNotes(lessonId) {
      return must(await sb.from('lesson_teacher_notes').select('*').eq('lesson_id', lessonId).maybeSingle()) as TeacherNotes | null
    },

    async saveTeacherNotes(lessonId, n) {
      must(await sb.rpc('save_teacher_notes', { lid: lessonId, p_self: n.self_ratings, p_class: n.class_ratings, p_note: n.note }))
    },

    async quizzes(classId) {
      return must(await sb.from('quizzes').select('*').eq('class_id', classId).order('updated_at', { ascending: false })) as Quiz[]
    },

    async quizSessions(classId) {
      return must(
        await sb
          .from('quiz_sessions')
          .select('id, quiz_id, class_id, title, status, created_at, finished_at')
          .eq('class_id', classId)
          .order('created_at', { ascending: false })
          .limit(30),
      ) as QuizSession[]
    },

    async saveQuiz(classId, id, title, questions) {
      return must(await sb.rpc('save_quiz', { cid: classId, qid: id, p_title: title, p_questions: questions })) as string
    },

    async deleteQuiz(id) {
      must(await sb.from('quizzes').delete().eq('id', id))
    },

    async liveQuiz(classId) {
      return must(await sb.rpc('live_quiz', { cid: classId })) as LiveQuiz | null
    },

    async startQuiz(quizId) {
      return must(await sb.rpc('start_quiz', { qid: quizId })) as string
    },

    async quizControl(sessionId, action) {
      must(await sb.rpc('quiz_control', { sid: sessionId, action }))
    },

    async joinQuiz(sessionId) {
      must(await sb.rpc('join_quiz', { sid: sessionId }))
    },

    async answerQuiz(sessionId, question, choice) {
      must(await sb.rpc('answer_quiz', { sid: sessionId, q: question, p_choice: choice }))
    },

    async quizState(sessionId) {
      return must(await sb.rpc('quiz_state', { sid: sessionId })) as QuizState
    },

    async myConsent() {
      const me = await uid()
      const row = must(await sb.from('consents').select('*').eq('user_id', me).maybeSingle()) as Consent | null
      return row && row.terms_version === TERMS_VERSION ? row : null
    },

    async acceptTerms(minor, guardianName, showInRanking) {
      must(await sb.rpc('accept_terms', { p_minor: minor, p_guardian: guardianName, p_show: showInRanking }))
    },

    async setRankingVisibility(show) {
      must(await sb.rpc('set_ranking_visibility', { p_show: show }))
    },

    async myOlympiads() {
      return must(await sb.rpc('my_olympiads')) as OlympiadSummary[]
    },

    async createOlympiad(o, classIds) {
      return must(
        await sb.rpc('create_olympiad', { p_title: o.title, p_description: o.description, p_starts: o.starts_at, p_ends: o.ends_at, p_classes: classIds }),
      ) as string
    },

    async updateOlympiad(id, o) {
      must(await sb.rpc('update_olympiad', { oid: id, p_title: o.title, p_description: o.description, p_starts: o.starts_at, p_ends: o.ends_at }))
    },

    async deleteOlympiad(id) {
      const rows = must(await sb.from('olympiads').delete().eq('id', id).select('id')) as unknown[]
      if (!rows.length) throw new Error('Só quem criou a olimpíada pode apagá-la.')
    },

    async joinOlympiad(code) {
      return must(await sb.rpc('join_olympiad', { p_code: code })) as string
    },

    async setOlympiadClass(olympiadId, classId, included) {
      must(await sb.rpc('set_olympiad_class', { oid: olympiadId, cid: classId, p_in: included }))
    },

    async olympiad(id) {
      return must(await sb.rpc('olympiad_detail', { oid: id })) as OlympiadDetail
    },

    async saveRound(olympiadId, roundId, r, answerKey) {
      return must(
        await sb.rpc('save_round', {
          oid: olympiadId,
          rid: roundId,
          p_title: r.title,
          p_opens: r.opens_at,
          p_closes: r.closes_at,
          p_question_ids: r.question_ids,
          p_answers: answerKey,
        }),
      ) as string
    },

    async deleteRound(roundId) {
      must(await sb.from('olympiad_rounds').delete().eq('id', roundId))
    },

    async myRoundAnswers(roundId) {
      return must(await sb.rpc('my_round_answers', { rid: roundId })) as OlympiadAnswer[]
    },

    async answerOlympiad(roundId, questionId, choice) {
      return must(await sb.rpc('answer_olympiad', { rid: roundId, qid: questionId, p_choice: choice })) as OlympiadAnswerResult
    },

    async olympiadBoard(olympiadId) {
      return must(await sb.rpc('olympiad_board', { oid: olympiadId })) as OlympiadBoard
    },

    async olympiadFeed(olympiadId) {
      return must(await sb.rpc('olympiad_feed', { oid: olympiadId })) as OlympiadEvent[]
    },

    async myCampaigns() {
      return must(await sb.rpc('my_campaigns')) as CampaignSummary[]
    },

    async createCampaign(c, classIds) {
      return must(
        await sb.rpc('create_campaign', {
          p_title: c.title, p_description: c.description, p_place: c.place, p_starts: c.starts_on, p_ends: c.ends_on, p_classes: classIds,
        }),
      ) as string
    },

    async updateCampaign(id, c) {
      must(
        await sb.rpc('update_campaign', {
          camp: id, p_title: c.title, p_description: c.description, p_place: c.place, p_starts: c.starts_on, p_ends: c.ends_on,
        }),
      )
    },

    async deleteCampaign(id) {
      const rows = must(await sb.from('campaigns').delete().eq('id', id).select('id')) as unknown[]
      if (!rows.length) throw new Error('Só quem criou a campanha pode apagá-la.')
    },

    async joinCampaign(code) {
      return must(await sb.rpc('join_campaign', { p_code: code })) as string
    },

    async setCampaignClass(campaignId, classId, included) {
      must(await sb.rpc('set_campaign_class', { camp: campaignId, klass: classId, p_in: included }))
    },

    async campaign(id) {
      return must(await sb.rpc('campaign_detail', { camp: id })) as CampaignDetail
    },

    async saveActivity(campaignId, activityId, a) {
      return must(
        await sb.rpc('save_activity', {
          camp: campaignId,
          aid: activityId,
          p_kind: a.kind,
          p_title: a.title,
          p_description: a.description,
          p_speaker: a.speaker,
          p_place: a.place,
          p_starts: a.starts_at,
          p_ends: a.ends_at,
          p_capacity: a.capacity,
        }),
      ) as string
    },

    async deleteActivity(activityId) {
      const rows = must(await sb.from('campaign_activities').delete().eq('id', activityId).select('id')) as unknown[]
      if (!rows.length) throw new Error('Só organizadores apagam atividades.')
    },

    async signUpActivity(activityId, signed) {
      must(await sb.rpc('signup_activity', { aid: activityId, p_in: signed }))
    },

    async attendance(activityId) {
      return must(await sb.rpc('activity_attendance', { aid: activityId })) as AttendanceRow[]
    },

    async setAttendance(activityId, studentId, present) {
      must(await sb.rpc('set_attendance', { aid: activityId, uid: studentId, p_present: present }))
    },

    async campaignReport(campaignId) {
      return must(await sb.rpc('campaign_report', { camp: campaignId })) as CampaignReportRow[]
    },
  }
}
