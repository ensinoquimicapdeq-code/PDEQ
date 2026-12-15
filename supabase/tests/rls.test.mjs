// Testa as regras de acesso do banco num Postgres local (PGlite), simulando o Supabase.
// Rode com: npm run test:db
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const dir = process.argv[2] ?? fileURLToPath(new URL('../migrations', import.meta.url))
const db = new PGlite()
let failures = 0
const ok = (cond, msg) => {
  console.log(`${cond ? '✓' : '✗'} ${msg}`)
  if (!cond) failures++
}

// --- stubs do Supabase: schema auth, papéis e storage ---
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to authenticated, anon;
  grant execute on function auth.uid() to authenticated, anon;
  grant usage on schema public to authenticated, anon;

  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated;
  grant select, insert, delete on storage.objects to authenticated;
`)

await db.exec(readFileSync(`${dir}/0001_turmas.sql`, 'utf8'))
await db.exec(readFileSync(`${dir}/0002_materiais_storage.sql`, 'utf8'))
await db.exec(readFileSync(`${dir}/0003_cadastro_email.sql`, 'utf8'))
await db.exec(readFileSync(`${dir}/0004_tarefas.sql`, 'utf8'))
await db.exec(readFileSync(`${dir}/0005_avaliacoes.sql`, 'utf8'))
await db.exec(readFileSync(`${dir}/0006_quiz.sql`, 'utf8'))
ok(true, 'migrações aplicadas sem erro')

const U = {
  prof: '00000000-0000-0000-0000-000000000001',
  ana: '00000000-0000-0000-0000-000000000002',
  bia: '00000000-0000-0000-0000-000000000003',
  intruso: '00000000-0000-0000-0000-000000000004',
}
for (const [name, id] of Object.entries(U)) {
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [
    id,
    `${name}@exemplo.com`,
    { full_name: name.toUpperCase(), avatar_url: null },
  ])
}
ok((await db.query('select count(*)::int n from public.profiles')).rows[0].n === 4, 'perfis criados pelo gatilho do login')

/** Executa como um usuário logado (papel authenticated). */
async function as(user, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user])
    await tx.exec('set local role authenticated')
    return tx.query(sql, params)
  })
}
async function fails(user, sql, params = []) {
  try {
    await as(user, sql, params)
    return false
  } catch (e) {
    return e.message
  }
}

// --- turma ---
const cls = (await as(U.prof, `select * from public.create_class('Química 2º ano', 'Técnico em Química', '')`)).rows[0]
ok(/^[a-z2-9]{7}$/.test(cls.code), `professor cria turma com código ${cls.code}`)

const joined = (await as(U.ana, `select public.join_class($1) id`, [cls.code.toUpperCase()])).rows[0].id
ok(joined === cls.id, 'aluna entra pelo código (maiúsculas aceitas)')
await as(U.bia, `select public.join_class($1)`, [cls.code])
ok(Boolean(await fails(U.ana, `select public.join_class('zzzzzzz')`)), 'código inexistente é recusado')

ok((await as(U.intruso, `select * from public.classes`)).rows.length === 0, 'quem não participa não vê a turma')
ok((await as(U.ana, `select * from public.classes`)).rows.length === 1, 'aluna vê a turma')
ok(Boolean(await fails(U.ana, `insert into public.class_members (class_id, user_id, role) values ($1, $2, 'teacher')`, [cls.id, U.ana])), 'aluna não se promove a professora inserindo membro')
const promo = await as(U.ana, `update public.class_members set role = 'teacher' where user_id = $1 returning *`, [U.ana])
ok(promo.rows.length === 0, 'aluna não muda o próprio papel')
ok(Boolean(await fails(U.prof, `update public.classes set owner_id = $1`, [U.ana])), 'ninguém troca o dono da turma')
ok(Boolean(await fails(U.prof, `update public.classes set code = 'aaaaaaa'`)), 'código só muda pela função')

// --- perfis e e-mails ---
ok(Boolean(await fails(U.ana, `select email from public.profiles`)), 'aluna não lê a coluna de e-mail')
const rosterAna = (await as(U.ana, `select * from public.class_roster($1)`, [cls.id])).rows
ok(rosterAna.length === 3 && rosterAna.every((r) => r.email === null), 'aluna vê colegas sem e-mail')
const rosterProf = (await as(U.prof, `select * from public.class_roster($1)`, [cls.id])).rows
ok(rosterProf.every((r) => r.email), 'professor vê e-mails')
ok((await as(U.intruso, `select id from public.profiles`)).rows.length === 1, 'intruso só vê o próprio perfil')
ok(Boolean(await fails(U.intruso, `select * from public.class_roster($1)`, [cls.id])), 'intruso não lista a turma')

// --- cadastro com e-mail e senha ---
async function anon(sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.exec('set local role anon')
    return tx.query(sql, params)
  })
}
const opcoes = (await anon(`select * from public.signup_classes()`)).rows
ok(opcoes.length === 1 && opcoes[0].id === cls.id && !('code' in opcoes[0]), 'visitante vê as turmas do cadastro, sem o código')
const caio = '00000000-0000-0000-0000-000000000005'
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'caio@exemplo.com', $2)`, [
  caio,
  { full_name: '  Caio Pereira ', phone: '(98) 98888-7777', class_id: cls.id },
])
const perfilCaio = (await db.query(`select full_name, phone from public.profiles where id = $1`, [caio])).rows[0]
ok(perfilCaio.full_name === 'Caio Pereira' && perfilCaio.phone === '98988887777', 'cadastro guarda nome e telefone (só dígitos)')
ok((await as(caio, `select * from public.classes`)).rows.length === 1, 'cadastro com turma já entra nela')
ok((await as(caio, `select role from public.class_members where user_id = $1`, [caio])).rows[0].role === 'student', 'quem se cadastra entra como estudante')
const dani = '00000000-0000-0000-0000-000000000006'
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'dani@exemplo.com', $2)`, [
  dani,
  { full_name: 'Dani', phone: '123', class_id: 'nao-e-turma' },
])
ok((await db.query(`select phone from public.profiles where id = $1`, [dani])).rows[0].phone === null, 'telefone inválido não impede o cadastro')
ok((await as(dani, `select * from public.classes`)).rows.length === 0, 'turma inválida é ignorada')
const rosterTel = (await as(U.prof, `select * from public.class_roster($1)`, [cls.id])).rows
ok(rosterTel.find((r) => r.user_id === caio)?.phone === '98988887777', 'professor vê o telefone')
ok((await as(U.ana, `select * from public.class_roster($1)`, [cls.id])).rows.every((r) => r.phone === null), 'aluna não vê telefones')
ok(Boolean(await fails(U.ana, `select phone from public.profiles`)), 'aluna não lê a coluna de telefone')
await as(U.prof, `delete from public.class_members where user_id = $1`, [caio])

// --- mural ---
const aviso = (
  await as(U.prof, `insert into public.posts (class_id, author_id, kind, title, body, pinned) values ($1, $2, 'aviso', 'Bem-vindos', 'Leiam o tema 1', true) returning id`, [cls.id, U.prof])
).rows[0].id
ok(Boolean(aviso), 'professor publica e fixa aviso')
await as(U.ana, `insert into public.posts (class_id, author_id, kind, body) values ($1, $2, 'aviso', 'Dúvida sobre mol')`, [cls.id, U.ana])
ok(true, 'aluna publica no mural')
ok(Boolean(await fails(U.ana, `insert into public.posts (class_id, author_id, kind, title) values ($1, $2, 'material', 'PDF')`, [cls.id, U.ana])), 'aluna não publica material')
ok(Boolean(await fails(U.ana, `insert into public.posts (class_id, author_id, kind, body, pinned) values ($1, $2, 'aviso', 'x', true)`, [cls.id, U.ana])), 'aluna não fixa publicação')
ok(Boolean(await fails(U.ana, `insert into public.posts (class_id, author_id, kind, body) values ($1, $2, 'aviso', 'falso')`, [cls.id, U.prof])), 'aluna não publica em nome de outro')
ok(Boolean(await fails(U.intruso, `insert into public.posts (class_id, author_id, kind, body) values ($1, $2, 'aviso', 'spam')`, [cls.id, U.intruso])), 'intruso não publica')
const editAlheio = await as(U.bia, `update public.posts set body = 'hack' where id = $1 returning id`, [aviso])
ok(editAlheio.rows.length === 0, 'aluna não edita publicação alheia')

await as(U.prof, `update public.classes set students_can_post = false where id = $1`, [cls.id])
ok(Boolean(await fails(U.bia, `insert into public.posts (class_id, author_id, kind, body) values ($1, $2, 'aviso', 'oi')`, [cls.id, U.bia])), 'mural fechado para alunos quando o professor desativa')
await as(U.prof, `update public.classes set students_can_post = true where id = $1`, [cls.id])

await as(U.bia, `insert into public.comments (post_id, author_id, body) values ($1, $2, 'Obrigada!')`, [aviso, U.bia])
await as(U.bia, `insert into public.post_reactions (post_id, user_id, emoji) values ($1, $2, '❓')`, [aviso, U.bia])
ok((await as(U.ana, `select * from public.comments`)).rows.length === 1, 'colega lê comentário')
ok((await as(U.intruso, `select * from public.comments`)).rows.length === 0, 'intruso não lê comentário')
ok(Boolean(await fails(U.bia, `insert into public.post_reactions (post_id, user_id, emoji) values ($1, $2, '💩')`, [aviso, U.bia])), 'só as reações previstas')

// --- atividade e correção no servidor ---
const aid = (
  await as(
    U.prof,
    `select public.create_assignment($1, 'Lista de mol', '', 'exercicios', array['estequiometria'], array['es-01','es-02','es-03'], '{"es-01":2,"es-02":2,"es-03":2}'::jsonb, now() + interval '1 day', false) id`,
    [cls.id],
  )
).rows[0].id
ok(Boolean(aid), 'professor cria atividade com gabarito')
ok(Boolean(await fails(U.ana, `select public.create_assignment($1, 'x', '', 'exercicios', '{}', array['es-01'], '{}'::jsonb, null, true)`, [cls.id])), 'aluna não cria atividade')
ok((await as(U.ana, `select * from public.assignment_keys`)).rows.length === 0, 'aluna não lê o gabarito')
ok((await as(U.prof, `select * from public.assignment_keys`)).rows.length === 1, 'professor lê o gabarito')

const sub = (
  await as(
    U.ana,
    `insert into public.submissions (assignment_id, student_id, answers) values ($1, $2, $3) returning correct, total, score, late, class_id`,
    [aid, U.ana, JSON.stringify([{ questionId: 'es-01', chosen: 2 }, { questionId: 'es-02', chosen: 0 }, { questionId: 'es-03', chosen: null }, { questionId: 'es-01', chosen: 2 }, { questionId: 'xx-99', chosen: 1 }])],
  )
).rows[0]
ok(sub.correct === 1 && sub.total === 3 && sub.score === 33 && !sub.late && sub.class_id === cls.id, `nota calculada no servidor: ${sub.correct}/${sub.total} = ${sub.score}% (duplicadas e estranhas ignoradas)`)
ok(Boolean(await fails(U.ana, `update public.submissions set score = 100`)), 'aluna não altera a nota')
ok(Boolean(await fails(U.ana, `insert into public.submissions (assignment_id, student_id, answers) values ($1, $2, '[]')`, [aid, U.ana])), 'só uma entrega por aluna')
ok(Boolean(await fails(U.ana, `insert into public.submissions (assignment_id, student_id, answers, score) values ($1, $2, '[]', 100)`, [aid, U.bia])), 'aluna não entrega pela colega nem manda nota')
ok((await as(U.bia, `select * from public.submissions`)).rows.length === 0, 'colega não vê a entrega da outra')
ok((await as(U.prof, `select * from public.submissions`)).rows.length === 1, 'professor vê as entregas')
ok(Boolean(await fails(U.intruso, `insert into public.submissions (assignment_id, student_id, answers) values ($1, $2, '[]')`, [aid, U.intruso])), 'intruso não entrega')

await db.query(`update public.assignments set due_at = now() - interval '1 hour' where id = $1`, [aid])
const lateMsg = await fails(U.bia, `insert into public.submissions (assignment_id, student_id, answers) values ($1, $2, '[]')`, [aid, U.bia])
ok(/prazo/.test(lateMsg || ''), 'entrega após o prazo recusada quando não se aceita atraso')
await db.query(`update public.assignments set allow_late = true where id = $1`, [aid])
const late = (await as(U.bia, `insert into public.submissions (assignment_id, student_id, answers) values ($1, $2, '[]') returning late`, [aid, U.bia])).rows[0]
ok(late.late === true, 'entrega atrasada aceita e marcada como atrasada')

await as(U.prof, `delete from public.submissions where student_id = $1`, [U.ana])
ok((await as(U.prof, `select * from public.submissions where student_id = $1`, [U.ana])).rows.length === 0, 'professor libera nova entrega')

// --- arquivos ---
ok(Boolean(await fails(U.ana, `insert into storage.objects (bucket_id, name) values ('materiais', $1)`, [`${cls.id}/a.pdf`])), 'aluna não envia arquivo')
await as(U.prof, `insert into storage.objects (bucket_id, name) values ('materiais', $1)`, [`${cls.id}/aula.pdf`])
ok((await as(U.ana, `select * from storage.objects`)).rows.length === 1, 'aluna baixa material da turma')
ok((await as(U.intruso, `select * from storage.objects`)).rows.length === 0, 'intruso não vê arquivos')
ok(Boolean(await fails(U.prof, `insert into storage.objects (bucket_id, name) values ('materiais', 'nao-e-uuid/x.pdf')`)), 'arquivo fora da pasta da turma é recusado')

// --- tarefa com arquivo/link (sem questões) ---
const tid = (
  await as(
    U.prof,
    `select public.create_task($1, 'Relatório da prática', 'Enviem o PDF', '{}', '[{"title":"Roteiro","url":"https://exemplo.com"}]'::jsonb, $2::jsonb, now() + interval '1 day', true) id`,
    [cls.id, JSON.stringify([{ path: `${cls.id}/roteiro.pdf`, name: 'roteiro.pdf', size: 10 }])],
  )
).rows[0].id
ok(Boolean(tid), 'professor cria tarefa só com arquivo e link')
ok(Boolean(await fails(U.ana, `select public.create_task($1, 'x', '', '{}', '[]', '[]', null, true)`, [cls.id])), 'aluna não cria tarefa')
ok(Boolean(await fails(U.prof, `select public.create_task($1, 'x', '', '{}', '[]', $2::jsonb, null, true)`, [cls.id, JSON.stringify([{ path: 'outra-turma/x.pdf' }])])), 'tarefa não aceita arquivo de fora da turma')
ok(Boolean(await fails(U.prof, `insert into public.assignments (class_id, title, kind, question_ids, created_by) values ($1, 'x', 'exercicios', '{}', $2)`, [cls.id, U.prof])), 'lista sem questões continua proibida')

const pasta = `${cls.id}/entregas/${U.bia}/`
await as(U.bia, `insert into storage.objects (bucket_id, name) values ('materiais', $1)`, [`${pasta}relatorio.pdf`])
ok(true, 'aluna envia arquivo na própria pasta de entrega')
ok(Boolean(await fails(U.bia, `insert into storage.objects (bucket_id, name) values ('materiais', $1)`, [`${cls.id}/entregas/${U.prof}/x.pdf`])), 'aluna não envia na pasta de outra pessoa')
ok(Boolean(await fails(U.intruso, `insert into storage.objects (bucket_id, name) values ('materiais', $1)`, [`${cls.id}/entregas/${U.intruso}/x.pdf`])), 'intruso não envia entrega')
const visiveis = async (u) => (await as(u, `select name from storage.objects where name like '%/entregas/%'`)).rows.length
ok((await visiveis(U.bia)) === 1 && (await visiveis(U.prof)) === 1, 'aluna e professor veem o arquivo da entrega')
await as(U.ana, `select public.join_class($1)`, [cls.code])
ok((await visiveis(U.ana)) === 0, 'colega não vê o arquivo da entrega da outra')

ok(Boolean(await fails(U.bia, `insert into public.submissions (assignment_id, student_id) values ($1, $2)`, [tid, U.bia])), 'tarefa vazia é recusada')
ok(Boolean(await fails(U.bia, `insert into public.submissions (assignment_id, student_id, attachments) values ($1, $2, $3)`, [tid, U.bia, JSON.stringify([{ path: `${cls.id}/aula.pdf`, name: 'x', size: 1 }])])), 'entrega não aponta para arquivo fora da própria pasta')
const tsub = (
  await as(
    U.bia,
    `insert into public.submissions (assignment_id, student_id, note, attachments) values ($1, $2, 'Segue', $3) returning id, score, total, graded_at`,
    [tid, U.bia, JSON.stringify([{ path: `${pasta}relatorio.pdf`, name: 'relatorio.pdf', size: 10 }])],
  )
).rows[0]
ok(tsub.score === null && tsub.total === 0 && tsub.graded_at === null, 'tarefa entregue fica sem nota até o professor avaliar')
ok(Boolean(await fails(U.bia, `select public.grade_task($1, 100, 'eu mesma')`, [tsub.id])), 'aluna não se dá nota')
ok(Boolean(await fails(U.prof, `select public.grade_task($1, 120, '')`, [tsub.id])), 'nota acima de 100 é recusada')
const autoSub = (await as(U.prof, `select id from public.submissions where assignment_id = $1 limit 1`, [aid])).rows[0]
ok(Boolean(await fails(U.prof, `select public.grade_task($1, 90, '')`, [autoSub.id])), 'lista com questões não recebe nota manual')
await as(U.prof, `select public.grade_task($1, 85, 'Bom relatório')`, [tsub.id])
const graded = (await as(U.bia, `select score, feedback, graded_at from public.submissions where id = $1`, [tsub.id])).rows[0]
ok(graded.score === 85 && graded.feedback === 'Bom relatório' && graded.graded_at, 'professor dá nota e retorno, e a aluna vê')
const cancel = await as(U.bia, `delete from public.submissions where id = $1 returning id`, [tsub.id])
ok(cancel.rows.length === 0, 'aluna não cancela envio que já tem nota')
const anaSub = (await as(U.ana, `insert into public.submissions (assignment_id, student_id, links) values ($1, $2, '[{"title":"Doc","url":"https://exemplo.com/doc"}]') returning id`, [tid, U.ana])).rows[0]
ok((await as(U.ana, `delete from public.submissions where id = $1 returning id`, [anaSub.id])).rows.length === 1, 'aluna cancela envio de tarefa ainda sem nota')
const autoMine = (await as(U.bia, `select id from public.submissions where assignment_id = $1`, [aid])).rows[0]
ok((await as(U.bia, `delete from public.submissions where id = $1 returning id`, [autoMine.id])).rows.length === 0, 'aluna não apaga a entrega de uma lista')

// --- avaliação da aula (anônima) ---
const extra = { caio: '00000000-0000-0000-0000-0000000000c1', duda: '00000000-0000-0000-0000-0000000000c2' }
for (const [name, id] of Object.entries(extra)) {
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, `${name}@exemplo.com`, { full_name: name }])
  await as(id, `select public.join_class($1)`, [cls.code])
}
const lesson = (await as(U.prof, `select * from public.create_lesson($1, 'Aula de alcanos', null)`, [cls.id])).rows[0]
ok(Boolean(lesson?.id) && lesson.kind === 'aula', 'professor pede avaliação da aula')
ok(Boolean(await fails(U.ana, `select public.create_lesson($1, 'x', null)`, [cls.id])), 'aluna não cria avaliação')
ok((await as(U.ana, `select * from public.lessons`)).rows.length === 1, 'aluna vê a avaliação pedida')
ok((await as(U.intruso, `select * from public.lessons`)).rows.length === 0, 'intruso não vê')

const rate = (u, r, c = '') => as(u, `select public.submit_lesson_feedback($1, $2::jsonb, $3)`, [lesson.id, JSON.stringify(r), c])
ok(Boolean(await fails(U.ana, `select public.submit_lesson_feedback($1, '{"clareza":5}'::jsonb, '')`, [lesson.id])), 'avaliação incompleta é recusada')
ok(Boolean(await fails(U.ana, `select public.submit_lesson_feedback($1, '{"clareza":9,"interesse":5,"ritmo":5}'::jsonb, '')`, [lesson.id])), 'nota fora de 1 a 5 é recusada')
ok(Boolean(await fails(U.ana, `select public.submit_lesson_feedback($1, '{"clareza":5,"interesse":5,"ritmo":5,"extra":1}'::jsonb, '')`, [lesson.id])), 'item desconhecido é recusado')
await rate(U.ana, { clareza: 5, interesse: 4, ritmo: 3 }, 'Gostei dos exemplos')
ok(Boolean(await fails(U.ana, `select public.submit_lesson_feedback($1, '{"clareza":1,"interesse":1,"ritmo":1}'::jsonb, '')`, [lesson.id])), 'aluna vota uma vez só')
ok(Boolean(await fails(U.prof, `select public.submit_lesson_feedback($1, '{"clareza":5,"interesse":5,"ritmo":5}'::jsonb, '')`, [lesson.id])), 'professor não avalia a própria aula como aluno')
ok(Boolean(await fails(U.intruso, `select public.submit_lesson_feedback($1, '{"clareza":5,"interesse":5,"ritmo":5}'::jsonb, '')`, [lesson.id])), 'intruso não avalia')

let res = (await as(U.prof, `select public.lesson_results($1) r`, [lesson.id])).rows[0].r
ok(res.responses === 1 && res.averages === null && res.comments === null, 'com menos de 3 respostas o professor só vê a contagem')
await rate(extra.caio, { clareza: 3, interesse: 4, ritmo: 2 })
await rate(extra.duda, { clareza: 4, interesse: 4, ritmo: 4 }, 'Ritmo rápido')
res = (await as(U.prof, `select public.lesson_results($1) r`, [lesson.id])).rows[0].r
ok(res.responses === 3 && Number(res.averages.clareza) === 4 && res.distribution.ritmo[1] === 1 && res.comments.length === 2, `resumo com 3 respostas: clareza ${res.averages.clareza}, 2 comentários`)
ok(Boolean(await fails(U.ana, `select public.lesson_results($1)`, [lesson.id])), 'aluna não vê o resumo')
ok(Boolean(await fails(U.prof, `select * from public.lesson_feedback`)), 'ninguém lê as respostas direto')
ok((await as(U.prof, `select * from public.lesson_votes`)).rows.length === 0, 'professor não vê quem votou')
ok((await as(U.ana, `select * from public.lesson_votes`)).rows.length === 1, 'aluna vê só o próprio voto')
const cols = (await db.query(`select column_name from information_schema.columns where table_name = 'lesson_feedback'`)).rows.map((r) => r.column_name)
ok(!cols.some((c) => /student|user|author|_at$/.test(c)), 'resposta guardada sem aluno e sem horário')

await as(U.prof, `select public.save_teacher_notes($1, '{"planejamento":4,"tempo":3}'::jsonb, '{"participacao":5}'::jsonb, 'Faltou tempo para os exercícios')`, [lesson.id])
ok((await as(U.prof, `select * from public.lesson_teacher_notes`)).rows[0].note.startsWith('Faltou'), 'professor salva autoavaliação e avaliação da turma')
ok((await as(U.ana, `select * from public.lesson_teacher_notes`)).rows.length === 0, 'aluna não lê a autoavaliação')
ok(Boolean(await fails(U.prof, `select public.save_teacher_notes($1, '{"planejamento":7}'::jsonb, '{}'::jsonb, '')`, [lesson.id])), 'autoavaliação também só de 1 a 5')

const week = (await as(U.ana, `select public.submit_week_feedback($1, '{"geral":4}'::jsonb, 'Semana boa') id`, [cls.id])).rows[0].id
await as(extra.caio, `select public.submit_week_feedback($1, '{"geral":5}'::jsonb, '')`, [cls.id])
const weeks = (await as(U.prof, `select * from public.lessons where kind = 'semana'`)).rows
ok(weeks.length === 1 && weeks[0].id === week, 'opinião da semana cria uma rodada só por semana')
ok(Boolean(await fails(U.ana, `select public.submit_week_feedback($1, '{"geral":1}'::jsonb, '')`, [cls.id])), 'uma opinião por semana')

await db.query(`update public.lessons set closes_at = now() - interval '1 minute' where id = $1`, [lesson.id])
ok(/encerrada/.test((await fails(U.bia, `select public.submit_lesson_feedback($1, '{"clareza":5,"interesse":5,"ritmo":5}'::jsonb, '')`, [lesson.id])) || ''), 'avaliação encerrada não recebe resposta')

// --- quiz ao vivo ---
const QZ = [
  { prompt: 'Qual o grupo funcional do etanol?', options: ['Hidroxila', 'Carbonila', 'Carboxila'], answer: 0, seconds: 20 },
  { prompt: 'Quantos carbonos tem o propano?', options: ['2', '3'], answer: 1, seconds: 10 },
]
const saveQuiz = (u, questions, title = 'Revisão') => as(u, `select public.save_quiz($1, null, $2, $3::jsonb) id`, [cls.id, title, JSON.stringify(questions)])
const qid = (await saveQuiz(U.prof, QZ)).rows[0].id
ok(Boolean(qid), 'professor monta quiz')
ok(Boolean(await fails(U.ana, `select public.save_quiz($1, null, 'x', $2::jsonb)`, [cls.id, JSON.stringify(QZ)])), 'aluna não monta quiz')
ok(Boolean(await fails(U.prof, `select public.save_quiz($1, null, 'x', $2::jsonb)`, [cls.id, JSON.stringify([{ ...QZ[0], answer: 3 }])])), 'resposta fora das alternativas é recusada')
ok(Boolean(await fails(U.prof, `select public.save_quiz($1, null, 'x', $2::jsonb)`, [cls.id, JSON.stringify([{ ...QZ[0], options: ['a', 'b', 'c', 'd', 'e'] }])])), 'mais de 4 alternativas é recusado')
ok(Boolean(await fails(U.prof, `select public.save_quiz($1, null, 'x', $2::jsonb)`, [cls.id, JSON.stringify([{ ...QZ[0], seconds: 2 }])])), 'tempo abaixo de 5 s é recusado')
ok(Boolean(await fails(U.prof, `select public.save_quiz($1, null, 'x', '[]'::jsonb)`, [cls.id])), 'quiz sem perguntas é recusado')
await as(U.prof, `select public.save_quiz($1, $2, 'Revisão de orgânica', $3::jsonb)`, [cls.id, qid, JSON.stringify(QZ)])
ok((await as(U.prof, `select title from public.quizzes`)).rows[0].title === 'Revisão de orgânica', 'professor edita o quiz')
ok((await as(U.ana, `select * from public.quizzes`)).rows.length === 0, 'aluna não lê os quizzes (nem as respostas)')

ok(Boolean(await fails(U.ana, `select public.start_quiz($1)`, [qid])), 'aluna não inicia partida')
const sid = (await as(U.prof, `select public.start_quiz($1) id`, [qid])).rows[0].id
ok((await as(U.ana, `select * from public.quiz_sessions`)).rows.length === 0, 'aluna não lê a partida direto')
ok((await as(U.ana, `select public.live_quiz($1) l`, [cls.id])).rows[0].l?.id === sid, 'aluna acha a partida aberta')
ok((await as(U.intruso, `select public.live_quiz($1) l`, [cls.id])).rows[0].l === null, 'intruso não acha a partida')
ok(Boolean(await fails(U.intruso, `select public.join_quiz($1)`, [sid])), 'intruso não entra')
ok(Boolean(await fails(U.prof, `select public.join_quiz($1)`, [sid])), 'professor não joga a própria partida')
await as(U.ana, `select public.join_quiz($1)`, [sid])
await as(U.ana, `select public.join_quiz($1)`, [sid])
await as(extra.caio, `select public.join_quiz($1)`, [sid])
const state = async (u) => (await as(u, `select public.quiz_state($1) s`, [sid])).rows[0].s
let st = await state(U.prof)
ok(st.status === 'lobby' && st.players === 2 && st.names.includes('caio'), 'sala de espera mostra quem entrou')
ok(Boolean(await fails(U.ana, `select public.answer_quiz($1, 0, 0)`, [sid])), 'não responde antes de a pergunta abrir')
ok(Boolean(await fails(U.ana, `select public.quiz_control($1, 'next')`, [sid])), 'aluna não conduz a partida')

await as(U.prof, `select public.quiz_control($1, 'next')`, [sid])
st = await state(U.ana)
ok(st.status === 'question' && st.question.options.length === 3 && !JSON.stringify(st).includes('"answer"') && st.reveal === null, 'aluna recebe a pergunta sem a resposta')
await as(U.ana, `select public.answer_quiz($1, 0, 0)`, [sid])
ok(Boolean(await fails(U.ana, `select public.answer_quiz($1, 0, 1)`, [sid])), 'uma resposta por pergunta')
await as(extra.caio, `select public.answer_quiz($1, 0, 2)`, [sid])
ok(Boolean(await fails(U.ana, `select public.answer_quiz($1, 1, 0)`, [sid])), 'não responde pergunta que não está aberta')
ok(Boolean(await fails(U.prof, `select public.answer_quiz($1, 0, 0)`, [sid])), 'professor não responde')
ok(Boolean(await fails(extra.duda, `select public.answer_quiz($1, 0, 7)`, [sid])), 'alternativa inexistente é recusada')
st = await state(U.ana)
ok(st.me.choice === 0 && st.me.correct === null && st.answered === 2, 'durante a pergunta a aluna não sabe se acertou')
await db.query(`update public.quiz_sessions set question_started_at = now() - interval '1 minute' where id = $1`, [sid])
ok(/tempo/.test((await fails(extra.duda, `select public.answer_quiz($1, 0, 0)`, [sid])) || ''), 'resposta depois do tempo é recusada')

await as(U.prof, `select public.quiz_control($1, 'reveal')`, [sid])
st = await state(U.ana)
ok(st.reveal.answer === 0 && st.reveal.counts.join() === '1,0,1', 'resposta e contagem aparecem na revelação')
ok(st.me.correct === true && st.me.points >= 500 && st.me.points <= 1000 && st.me.rank === 1, `acerto rápido vale ${st.me.points} pontos`)
ok(st.leaderboard.length === 2 && st.leaderboard[0].me === true && st.leaderboard[0].name === 'ANA', 'placar com nome curto')
ok((await state(extra.caio)).me.correct === false && (await state(extra.caio)).me.points === 0, 'erro vale zero')

await as(U.prof, `select public.quiz_control($1, 'next')`, [sid])
await as(U.ana, `select public.answer_quiz($1, 1, 1)`, [sid])
await as(U.prof, `select public.quiz_control($1, 'reveal')`, [sid])
st = await state(U.ana)
ok(st.me.points > 1000 && st.me.streak === 2, `acerto seguido ganha bônus (${st.me.points} pontos, sequência ${st.me.streak})`)
await as(U.prof, `select public.quiz_control($1, 'next')`, [sid])
st = await state(U.prof)
ok(st.status === 'finished' && st.leaderboard.length === 2 && st.question === null, 'fim da partida com o placar completo para o professor')
ok(Boolean(await fails(U.prof, `select public.quiz_control($1, 'next')`, [sid])), 'partida encerrada não avança')
ok((await as(U.ana, `select public.live_quiz($1) l`, [cls.id])).rows[0].l === null, 'sem partida aberta depois do fim')
ok(Boolean(await fails(U.prof, `select * from public.quiz_answers`)), 'ninguém lê as respostas direto')
const sid2 = (await as(U.prof, `select public.start_quiz($1) id`, [qid])).rows[0].id
const sid3 = (await as(U.prof, `select public.start_quiz($1) id`, [qid])).rows[0].id
ok((await as(U.prof, `select id from public.quiz_sessions where status <> 'finished'`)).rows.map((r) => r.id).join() === sid3 && sid2 !== sid3, 'nova partida encerra a anterior')
ok((await db.query(`select public.short_name('  Ana Beatriz  Lima ') n`)).rows[0].n === 'Ana L.', 'nome curto: primeiro nome e inicial do último')

// --- saída e remoção ---
ok(Boolean(await fails(U.prof, `delete from public.class_members where user_id = $1 returning 1`, [U.prof])) || (await as(U.prof, `delete from public.class_members where user_id = $1 returning 1`, [U.prof])).rows.length === 0, 'dono não sai da própria turma')
await as(U.bia, `delete from public.class_members where user_id = $1`, [U.bia])
ok((await as(U.bia, `select * from public.classes`)).rows.length === 0, 'aluna sai da turma e deixa de vê-la')
ok(Boolean(await fails(U.prof, `select * from public.posts`)) === false, 'consultas normais do professor continuam funcionando')

// anônimo
let anonBlocked = false
try {
  await db.transaction(async (tx) => {
    await tx.exec('set local role anon')
    await tx.query('select * from public.classes')
  })
} catch {
  anonBlocked = true
}
ok(anonBlocked, 'visitante sem login não acessa nada')

console.log(failures ? `\n${failures} FALHA(S)` : '\nTodas as regras se comportaram como esperado.')
process.exit(failures ? 1 : 0)
