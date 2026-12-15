-- =====================================================================
-- PDEQ · Quiz ao vivo
-- Rode depois de 0005_avaliacoes.sql.
--
-- O professor monta o quiz (formulário, .csv ou questões do PDEQ) e joga
-- com a turma: a tela dele vai no projetor e os alunos respondem pelo celular.
--   * quizzes: os quizzes da turma, com a resposta certa (só professores leem);
--   * quiz_sessions: cada partida, com uma cópia das perguntas;
--   * quiz_players / quiz_answers: quem entrou e o que respondeu.
-- Os alunos não leem nenhuma dessas tabelas direto: recebem só a pergunta
-- da vez (sem a resposta) por quiz_state, e a pontuação é calculada aqui.
-- =====================================================================

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  questions jsonb not null check (jsonb_typeof(questions) = 'array'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index quizzes_class_idx on public.quizzes (class_id, updated_at desc);

create table public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  title text not null,
  -- cópia: editar o quiz depois não muda uma partida já jogada
  questions jsonb not null,
  status text not null default 'lobby' check (status in ('lobby', 'question', 'reveal', 'finished')),
  current integer not null default -1,
  question_started_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index quiz_sessions_quiz_idx on public.quiz_sessions (quiz_id, created_at desc);
-- uma partida aberta por turma
create unique index quiz_sessions_live on public.quiz_sessions (class_id) where status <> 'finished';

create table public.quiz_players (
  session_id uuid not null references public.quiz_sessions (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (session_id, student_id)
);

create table public.quiz_answers (
  session_id uuid not null,
  student_id uuid not null,
  question integer not null,
  choice integer not null,
  correct boolean not null,
  points integer not null,
  ms integer not null,
  primary key (session_id, student_id, question),
  foreign key (session_id, student_id) references public.quiz_players (session_id, student_id) on delete cascade
);

alter table public.quizzes enable row level security;
alter table public.quiz_sessions enable row level security;
alter table public.quiz_players enable row level security;
alter table public.quiz_answers enable row level security;

revoke all on public.quizzes, public.quiz_sessions, public.quiz_players, public.quiz_answers from anon, authenticated;
grant select, delete on public.quizzes to authenticated;
grant select, delete on public.quiz_sessions to authenticated;
-- quiz_players e quiz_answers: nenhum acesso direto.

create policy "professores veem os quizzes" on public.quizzes
  for select to authenticated using (public.is_teacher(class_id));
create policy "professores apagam quizzes" on public.quizzes
  for delete to authenticated using (public.is_teacher(class_id));
create policy "professores veem as partidas" on public.quiz_sessions
  for select to authenticated using (public.is_teacher(class_id));
create policy "professores apagam partidas" on public.quiz_sessions
  for delete to authenticated using (public.is_teacher(class_id));

-- ---------------------------------------------------------------------
-- Auxiliares
-- ---------------------------------------------------------------------

-- Cada pergunta: {"prompt": texto, "options": [2 a 4 textos], "answer": índice, "seconds": 5 a 120}
create function public.valid_quiz(q jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  e jsonb;
  o jsonb;
  n integer;
begin
  if q is null or jsonb_typeof(q) <> 'array' or jsonb_array_length(q) not between 1 and 50 then
    return false;
  end if;
  for e in select value from jsonb_array_elements(q) loop
    if jsonb_typeof(e) <> 'object'
      or jsonb_typeof(e -> 'prompt') is distinct from 'string'
      or char_length(trim(e ->> 'prompt')) not between 1 and 400
      or jsonb_typeof(e -> 'options') is distinct from 'array'
      or jsonb_typeof(e -> 'answer') is distinct from 'number'
      or jsonb_typeof(e -> 'seconds') is distinct from 'number'
      or (e ->> 'answer') !~ '^[0-3]$'
      or (e ->> 'seconds') !~ '^[0-9]{1,3}$'
      or (e ->> 'seconds')::int not between 5 and 120 then
      return false;
    end if;
    n := jsonb_array_length(e -> 'options');
    if n not between 2 and 4 or (e ->> 'answer')::int >= n then
      return false;
    end if;
    for o in select value from jsonb_array_elements(e -> 'options') loop
      if jsonb_typeof(o) <> 'string' or char_length(trim(o #>> '{}')) not between 1 and 160 then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end;
$$;

-- "Ana Beatriz Lima" -> "Ana L.": o placar mostra só o primeiro nome e a inicial.
create function public.short_name(n text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(p[1], '') = '' then 'Estudante'
    when cardinality(p) = 1 then p[1]
    else p[1] || ' ' || upper(left(p[cardinality(p)], 1)) || '.'
  end
  from (select regexp_split_to_array(trim(coalesce(n, '')), '\s+') p) x
$$;

-- ---------------------------------------------------------------------
-- Funções chamadas pelo site
-- ---------------------------------------------------------------------

-- Cria (qid nulo) ou altera um quiz.
create function public.save_quiz(cid uuid, qid uuid, p_title text, p_questions jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  rid uuid;
begin
  if not public.is_teacher(cid) then
    raise exception 'Só professores da turma montam quizzes.';
  end if;
  if char_length(trim(coalesce(p_title, ''))) not between 1 and 140 then
    raise exception 'Dê um título ao quiz.';
  end if;
  if not public.valid_quiz(p_questions) then
    raise exception 'Confira as perguntas: de 1 a 50, cada uma com 2 a 4 alternativas, a certa marcada e de 5 a 120 segundos.';
  end if;
  if qid is null then
    insert into public.quizzes (class_id, title, questions, created_by)
    values (cid, trim(p_title), p_questions, auth.uid())
    returning id into rid;
  else
    update public.quizzes set title = trim(p_title), questions = p_questions, updated_at = now()
    where id = qid and class_id = cid
    returning id into rid;
    if rid is null then
      raise exception 'Quiz não encontrado nesta turma.';
    end if;
  end if;
  return rid;
end;
$$;

-- Abre uma partida (encerra a que estiver aberta na turma).
create function public.start_quiz(qid uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  qz public.quizzes;
  sid uuid;
begin
  select * into qz from public.quizzes where id = qid;
  if not found or not public.is_teacher(qz.class_id) then
    raise exception 'Só professores da turma iniciam o quiz.';
  end if;
  update public.quiz_sessions set status = 'finished', finished_at = now()
  where class_id = qz.class_id and status <> 'finished';
  insert into public.quiz_sessions (quiz_id, class_id, title, questions, created_by)
  values (qz.id, qz.class_id, qz.title, qz.questions, auth.uid())
  returning id into sid;
  return sid;
end;
$$;

-- next: próxima pergunta (ou fim); reveal: mostra a resposta; finish: encerra.
create function public.quiz_control(sid uuid, action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.quiz_sessions;
begin
  select * into s from public.quiz_sessions where id = sid for update;
  if not found or not public.is_teacher(s.class_id) then
    raise exception 'Só professores da turma conduzem o quiz.';
  end if;
  if s.status = 'finished' then
    raise exception 'Esta partida já terminou.' using errcode = 'P0001';
  end if;
  if action = 'next' then
    if s.current + 1 >= jsonb_array_length(s.questions) then
      update public.quiz_sessions set status = 'finished', finished_at = now() where id = sid;
    else
      update public.quiz_sessions
      set status = 'question', current = s.current + 1, question_started_at = now()
      where id = sid;
    end if;
  elsif action = 'reveal' then
    if s.status = 'question' then
      update public.quiz_sessions set status = 'reveal' where id = sid;
    end if;
  elsif action = 'finish' then
    update public.quiz_sessions set status = 'finished', finished_at = now() where id = sid;
  else
    raise exception 'Ação desconhecida.';
  end if;
end;
$$;

create function public.join_quiz(sid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.quiz_sessions;
begin
  select * into s from public.quiz_sessions where id = sid;
  if not found or not public.is_member(s.class_id) or public.is_teacher(s.class_id) then
    raise exception 'Só estudantes da turma jogam o quiz.';
  end if;
  if s.status = 'finished' then
    raise exception 'Esta partida já terminou.' using errcode = 'P0001';
  end if;
  insert into public.quiz_players (session_id, student_id) values (sid, auth.uid())
  on conflict do nothing;
end;
$$;

-- Resposta do aluno. Pontos: até 1000 pela rapidez (mínimo 500 acertando)
-- e +100 por acerto seguido antes deste (até +500).
create function public.answer_quiz(sid uuid, q integer, p_choice integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.quiz_sessions;
  item jsonb;
  limit_ms integer;
  elapsed integer;
  hit boolean;
  streak integer := 0;
  k integer;
begin
  select * into s from public.quiz_sessions where id = sid;
  if not found or not public.is_member(s.class_id) or public.is_teacher(s.class_id) then
    raise exception 'Só estudantes da turma jogam o quiz.';
  end if;
  if s.status <> 'question' or s.current <> q then
    raise exception 'Esta pergunta já foi encerrada.' using errcode = 'P0001';
  end if;
  item := s.questions -> q;
  limit_ms := (item ->> 'seconds')::int * 1000;
  elapsed := greatest(0, (extract(epoch from (now() - s.question_started_at)) * 1000)::int);
  -- 2 s de tolerância para a internet lenta
  if elapsed > limit_ms + 2000 then
    raise exception 'O tempo acabou.' using errcode = 'P0001';
  end if;
  if p_choice is null or p_choice < 0 or p_choice >= jsonb_array_length(item -> 'options') then
    raise exception 'Alternativa inválida.';
  end if;
  elapsed := least(elapsed, limit_ms);
  hit := p_choice = (item ->> 'answer')::int;
  if hit then
    k := q - 1;
    while k >= 0 and exists (
      select 1 from public.quiz_answers a
      where a.session_id = sid and a.student_id = auth.uid() and a.question = k and a.correct
    ) loop
      streak := streak + 1;
      k := k - 1;
    end loop;
  end if;
  insert into public.quiz_players (session_id, student_id) values (sid, auth.uid()) on conflict do nothing;
  begin
    insert into public.quiz_answers (session_id, student_id, question, choice, correct, points, ms)
    values (
      sid, auth.uid(), q, p_choice, hit,
      case when hit then round(1000 - 500.0 * elapsed / limit_ms)::int + least(streak, 5) * 100 else 0 end,
      elapsed
    );
  exception when unique_violation then
    raise exception 'Você já respondeu esta pergunta.' using errcode = 'P0001';
  end;
end;
$$;

-- Partida aberta na turma (para o aluno achar o botão de entrar).
create function public.live_quiz(cid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_member(cid) then (
    select jsonb_build_object('id', s.id, 'title', s.title, 'status', s.status)
    from public.quiz_sessions s
    where s.class_id = cid and s.status <> 'finished'
  ) end
$$;

-- Tudo que as telas da partida mostram. O aluno nunca recebe a resposta
-- antes da hora, nem o que os colegas responderam.
create function public.quiz_state(sid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.quiz_sessions;
  teacher boolean;
  total integer;
  item jsonb;
  me uuid := auth.uid();
  mine public.quiz_answers;
  my_streak integer := 0;
  k integer;
  board jsonb;
  my_score integer;
  my_rank integer;
begin
  select * into s from public.quiz_sessions where id = sid;
  if not found or not public.is_member(s.class_id) then
    raise exception 'Você não participa desta turma.';
  end if;
  teacher := public.is_teacher(s.class_id);
  total := jsonb_array_length(s.questions);
  if s.current between 0 and total - 1 then
    item := s.questions -> s.current;
  end if;

  if s.status in ('reveal', 'finished') then
    select coalesce(jsonb_agg(jsonb_build_object('name', name, 'score', score, 'me', student_id = me) order by score desc, name), '[]')
    into board
    from (
      select p.student_id, public.short_name(pr.full_name) name, coalesce(sum(a.points), 0)::int score
      from public.quiz_players p
      join public.profiles pr on pr.id = p.student_id
      left join public.quiz_answers a on a.session_id = p.session_id and a.student_id = p.student_id
      where p.session_id = sid
      group by p.student_id, pr.full_name
      order by score desc, name
      limit case when teacher and s.status = 'finished' then 200 else 5 end
    ) x;
  end if;

  if not teacher then
    select coalesce(sum(points), 0)::int into my_score from public.quiz_answers where session_id = sid and student_id = me;
    select 1 + count(*)::int into my_rank
    from (
      select coalesce(sum(a.points), 0) score
      from public.quiz_players p
      left join public.quiz_answers a on a.session_id = p.session_id and a.student_id = p.student_id
      where p.session_id = sid
      group by p.student_id
    ) x
    where score > my_score;
    select * into mine from public.quiz_answers where session_id = sid and student_id = me and question = s.current;
    k := s.current;
    if s.status = 'question' and mine.question is null then
      k := k - 1;
    end if;
    while k >= 0 and exists (
      select 1 from public.quiz_answers a where a.session_id = sid and a.student_id = me and a.question = k and a.correct
    ) loop
      my_streak := my_streak + 1;
      k := k - 1;
    end loop;
  end if;

  return jsonb_build_object(
    'id', s.id,
    'class_id', s.class_id,
    'title', s.title,
    'status', s.status,
    'current', s.current,
    'total', total,
    'started_at', s.question_started_at,
    'now', now(),
    'seconds', (item ->> 'seconds')::int,
    'question', case when item is not null and s.status in ('question', 'reveal')
      then jsonb_build_object('prompt', item -> 'prompt', 'options', item -> 'options') end,
    'players', (select count(*) from public.quiz_players where session_id = sid),
    'answered', (select count(*) from public.quiz_answers where session_id = sid and question = s.current),
    'names', case when s.status = 'lobby' then (
      select coalesce(jsonb_agg(public.short_name(pr.full_name) order by p.joined_at), '[]')
      from public.quiz_players p join public.profiles pr on pr.id = p.student_id
      where p.session_id = sid
    ) end,
    'reveal', case when s.status = 'reveal' then jsonb_build_object(
      'answer', (item ->> 'answer')::int,
      'counts', (
        select jsonb_agg((
          select count(*) from public.quiz_answers a
          where a.session_id = sid and a.question = s.current and a.choice = i
        ) order by i)
        from generate_series(0, jsonb_array_length(item -> 'options') - 1) i
      )
    ) end,
    'leaderboard', board,
    'me', case when teacher then null else jsonb_build_object(
      'joined', exists (select 1 from public.quiz_players where session_id = sid and student_id = me),
      'choice', mine.choice,
      'correct', case when s.status = 'reveal' then coalesce(mine.correct, false) end,
      'points', case when s.status = 'reveal' then coalesce(mine.points, 0) end,
      'score', my_score,
      'rank', my_rank,
      'streak', my_streak
    ) end
  );
end;
$$;

revoke execute on function public.valid_quiz(jsonb) from public, anon;
revoke execute on function public.short_name(text) from public, anon;
revoke execute on function public.save_quiz(uuid, uuid, text, jsonb) from public, anon;
revoke execute on function public.start_quiz(uuid) from public, anon;
revoke execute on function public.quiz_control(uuid, text) from public, anon;
revoke execute on function public.join_quiz(uuid) from public, anon;
revoke execute on function public.answer_quiz(uuid, integer, integer) from public, anon;
revoke execute on function public.live_quiz(uuid) from public, anon;
revoke execute on function public.quiz_state(uuid) from public, anon;
grant execute on function public.save_quiz(uuid, uuid, text, jsonb) to authenticated;
grant execute on function public.start_quiz(uuid) to authenticated;
grant execute on function public.quiz_control(uuid, text) to authenticated;
grant execute on function public.join_quiz(uuid) to authenticated;
grant execute on function public.answer_quiz(uuid, integer, integer) to authenticated;
grant execute on function public.live_quiz(uuid) to authenticated;
grant execute on function public.quiz_state(uuid) to authenticated;
