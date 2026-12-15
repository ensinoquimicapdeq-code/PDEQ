-- =====================================================================
-- PDEQ · Olimpíadas e resultados abertos
-- Rode depois de 0006_quiz.sql.
--
-- Termo de uso (consents): o estudante aceita antes de participar. Quem é
-- menor de idade informa o nome do responsável e confirma que ele concorda;
-- tudo fica registrado com data e hora. O estudante escolhe se aparece no
-- ranking aberto (o padrão é não aparecer).
--
-- Olimpíada: professores organizam, várias turmas participam, e cada fase
-- traz questões do PDEQ com datas próprias. O estudante responde uma questão
-- por vez e vê na hora se acertou. Pontos e ofensiva (dias seguidos jogando)
-- são calculados aqui. Ranking e mural mostram nome, sobrenome e turma só de
-- quem aceitou aparecer; o professor da turma vê os próprios estudantes.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Termo de uso
-- ---------------------------------------------------------------------
create function public.terms_version()
returns text
language sql
immutable
set search_path = ''
as $$ select '2026-12' $$;

create table public.consents (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  terms_version text not null,
  accepted_at timestamptz not null default now(),
  minor boolean not null,
  guardian_name text check (guardian_name is null or char_length(guardian_name) between 3 and 120),
  guardian_confirmed_at timestamptz,
  show_in_ranking boolean not null default false,
  updated_at timestamptz not null default now(),
  check (not minor or (guardian_name is not null and guardian_confirmed_at is not null))
);
alter table public.consents enable row level security;
revoke all on public.consents from anon, authenticated;
grant select on public.consents to authenticated;
create policy "cada um vê o próprio aceite" on public.consents
  for select to authenticated using (user_id = auth.uid());

create function public.has_consent(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.consents
    where user_id = uid and terms_version = public.terms_version()
  )
$$;

create function public.accept_terms(p_minor boolean, p_guardian text, p_show boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  guardian text := nullif(regexp_replace(trim(coalesce(p_guardian, '')), '\s+', ' ', 'g'), '');
begin
  if auth.uid() is null then
    raise exception 'Entre com sua conta para continuar.';
  end if;
  if p_minor is null then
    raise exception 'Diga se você tem 18 anos ou mais.';
  end if;
  if p_minor and (guardian is null or char_length(guardian) < 3 or guardian !~ '\s') then
    raise exception 'Informe o nome completo do responsável.' using errcode = 'P0001';
  end if;
  insert into public.consents (user_id, terms_version, accepted_at, minor, guardian_name, guardian_confirmed_at, show_in_ranking, updated_at)
  values (
    auth.uid(), public.terms_version(), now(), p_minor,
    case when p_minor then left(guardian, 120) end,
    case when p_minor then now() end,
    coalesce(p_show, false), now()
  )
  on conflict (user_id) do update
    set terms_version = excluded.terms_version, accepted_at = excluded.accepted_at, minor = excluded.minor,
        guardian_name = excluded.guardian_name, guardian_confirmed_at = excluded.guardian_confirmed_at,
        show_in_ranking = excluded.show_in_ranking, updated_at = excluded.updated_at;
end;
$$;

create function public.set_ranking_visibility(p_show boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.consents set show_in_ranking = coalesce(p_show, false), updated_at = now()
  where user_id = auth.uid();
  if not found then
    raise exception 'Aceite o termo de uso primeiro.' using errcode = 'P0001';
  end if;
end;
$$;

-- "Ana Beatriz Lima" -> "Ana Lima": primeiro nome e um sobrenome.
create function public.display_name(n text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(p[1], '') = '' then 'Estudante'
    when cardinality(p) = 1 then p[1]
    else p[1] || ' ' || p[cardinality(p)]
  end
  from (select regexp_split_to_array(trim(coalesce(n, '')), '\s+') p) x
$$;

-- ---------------------------------------------------------------------
-- Olimpíadas
-- ---------------------------------------------------------------------
create table public.olympiads (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '' check (char_length(description) <= 2000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

-- código para outro professor organizar junto (só organizadores leem)
create table public.olympiad_codes (
  olympiad_id uuid primary key references public.olympiads (id) on delete cascade,
  code text not null unique
);

create table public.olympiad_organizers (
  olympiad_id uuid not null references public.olympiads (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (olympiad_id, user_id)
);

create table public.olympiad_classes (
  olympiad_id uuid not null references public.olympiads (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (olympiad_id, class_id)
);

create table public.olympiad_rounds (
  id uuid primary key default gen_random_uuid(),
  olympiad_id uuid not null references public.olympiads (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  position integer not null,
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  question_ids text[] not null check (cardinality(question_ids) between 1 and 30),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (closes_at > opens_at)
);
create index olympiad_rounds_idx on public.olympiad_rounds (olympiad_id, position);

create table public.olympiad_round_keys (
  round_id uuid primary key references public.olympiad_rounds (id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers) = 'object')
);

create table public.olympiad_answers (
  round_id uuid not null references public.olympiad_rounds (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  question_id text not null,
  class_id uuid references public.classes (id) on delete set null,
  choice integer not null,
  correct boolean not null,
  points integer not null,
  answered_at timestamptz not null default now(),
  primary key (round_id, student_id, question_id)
);
create index olympiad_answers_student_idx on public.olympiad_answers (student_id, answered_at);

alter table public.olympiads enable row level security;
alter table public.olympiad_codes enable row level security;
alter table public.olympiad_organizers enable row level security;
alter table public.olympiad_classes enable row level security;
alter table public.olympiad_rounds enable row level security;
alter table public.olympiad_round_keys enable row level security;
alter table public.olympiad_answers enable row level security;

revoke all on public.olympiads, public.olympiad_codes, public.olympiad_organizers, public.olympiad_classes,
  public.olympiad_rounds, public.olympiad_round_keys, public.olympiad_answers from anon, authenticated;
grant select, delete on public.olympiads to authenticated;
grant select on public.olympiad_codes to authenticated;
grant select on public.olympiad_organizers to authenticated;
grant select on public.olympiad_classes to authenticated;
grant select, delete on public.olympiad_rounds to authenticated;
grant select on public.olympiad_round_keys to authenticated;
-- olympiad_answers: nenhum acesso direto.

create function public.is_organizer(oid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.olympiad_organizers where olympiad_id = oid and user_id = auth.uid())
$$;

-- organiza ou participa por alguma turma
create function public.in_olympiad(oid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_organizer(oid) or exists (
    select 1 from public.olympiad_classes oc
    join public.class_members m on m.class_id = oc.class_id
    where oc.olympiad_id = oid and m.user_id = auth.uid()
  )
$$;

-- turma pela qual o estudante joga (a primeira incluída, se forem várias)
create function public.olympiad_student_class(oid uuid, uid uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select oc.class_id from public.olympiad_classes oc
  join public.class_members m on m.class_id = oc.class_id and m.user_id = uid and m.role = 'student'
  where oc.olympiad_id = oid
  order by oc.added_at, oc.class_id
  limit 1
$$;

-- quem está vendo é professor de uma turma (desta olimpíada) do estudante
create function public.teaches_in_olympiad(oid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.olympiad_classes oc
    join public.class_members t on t.class_id = oc.class_id and t.user_id = auth.uid() and t.role = 'teacher'
    join public.class_members s on s.class_id = oc.class_id and s.user_id = uid
    where oc.olympiad_id = oid
  )
$$;

-- dias seguidos (até hoje ou ontem) com pelo menos uma resposta na olimpíada
create function public.olympiad_streak(oid uuid, uid uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  d date := public.local_today();
  n integer := 0;
  days date[];
begin
  select array_agg(distinct (a.answered_at at time zone 'America/Fortaleza')::date) into days
  from public.olympiad_answers a join public.olympiad_rounds r on r.id = a.round_id
  where r.olympiad_id = oid and a.student_id = uid;
  if days is null then
    return 0;
  end if;
  if not d = any (days) then
    d := d - 1;
  end if;
  while d = any (days) loop
    n := n + 1;
    d := d - 1;
  end loop;
  return n;
end;
$$;

-- aparece com o nome no ranking e no mural para quem está vendo?
create function public.visible_student(oid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select uid = auth.uid()
    or public.teaches_in_olympiad(oid, uid)
    or exists (
      select 1 from public.consents c
      where c.user_id = uid and c.show_in_ranking and c.terms_version = public.terms_version()
    )
$$;

create policy "participantes veem a olimpíada" on public.olympiads
  for select to authenticated using (public.in_olympiad(id));
create policy "quem criou apaga a olimpíada" on public.olympiads
  for delete to authenticated using (created_by = auth.uid());
create policy "organizadores veem o código" on public.olympiad_codes
  for select to authenticated using (public.is_organizer(olympiad_id));
create policy "participantes veem os organizadores" on public.olympiad_organizers
  for select to authenticated using (public.in_olympiad(olympiad_id));
create policy "participantes veem as turmas" on public.olympiad_classes
  for select to authenticated using (public.in_olympiad(olympiad_id));
create policy "participantes veem as fases" on public.olympiad_rounds
  for select to authenticated using (public.in_olympiad(olympiad_id));
create policy "organizadores apagam fases" on public.olympiad_rounds
  for delete to authenticated using (public.is_organizer(olympiad_id));
create policy "organizadores leem o gabarito" on public.olympiad_round_keys
  for select to authenticated
  using (public.is_organizer((select olympiad_id from public.olympiad_rounds where id = round_id)));

-- ---------------------------------------------------------------------
-- Funções chamadas pelo site: organização
-- ---------------------------------------------------------------------
create function public.create_olympiad(p_title text, p_description text, p_starts timestamptz, p_ends timestamptz, p_classes uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  new_code text;
  oid uuid;
  cid uuid;
begin
  if coalesce(cardinality(p_classes), 0) = 0 then
    raise exception 'Escolha pelo menos uma turma.';
  end if;
  foreach cid in array p_classes loop
    if not public.is_teacher(cid) then
      raise exception 'Você só pode incluir turmas em que é professor.';
    end if;
  end loop;
  if char_length(trim(coalesce(p_title, ''))) not between 1 and 140 then
    raise exception 'Dê um título à olimpíada.';
  end if;
  if p_starts is null or p_ends is null or p_ends <= p_starts then
    raise exception 'O fim precisa ser depois do início.';
  end if;
  insert into public.olympiads (title, description, starts_at, ends_at, created_by)
  values (trim(p_title), left(trim(coalesce(p_description, '')), 2000), p_starts, p_ends, auth.uid())
  returning id into oid;
  insert into public.olympiad_organizers (olympiad_id, user_id) values (oid, auth.uid());
  insert into public.olympiad_classes (olympiad_id, class_id, added_by)
  select oid, c, auth.uid() from (select distinct unnest(p_classes) c) x;
  loop
    new_code := '';
    for i in 1..8 loop
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.olympiad_codes where code = new_code);
  end loop;
  insert into public.olympiad_codes (olympiad_id, code) values (oid, new_code);
  return oid;
end;
$$;

create function public.update_olympiad(oid uuid, p_title text, p_description text, p_starts timestamptz, p_ends timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_organizer(oid) then
    raise exception 'Só organizadores alteram a olimpíada.';
  end if;
  if char_length(trim(coalesce(p_title, ''))) not between 1 and 140 then
    raise exception 'Dê um título à olimpíada.';
  end if;
  if p_starts is null or p_ends is null or p_ends <= p_starts then
    raise exception 'O fim precisa ser depois do início.';
  end if;
  update public.olympiads
  set title = trim(p_title), description = left(trim(coalesce(p_description, '')), 2000), starts_at = p_starts, ends_at = p_ends
  where id = oid;
end;
$$;

-- Outro professor entra como organizador com o código.
create function public.join_olympiad(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  oid uuid;
begin
  if not exists (select 1 from public.class_members where user_id = auth.uid() and role = 'teacher') then
    raise exception 'Só professores organizam olimpíadas.';
  end if;
  select olympiad_id into oid from public.olympiad_codes where code = lower(trim(coalesce(p_code, '')));
  if oid is null then
    raise exception 'Nenhuma olimpíada com esse código.' using errcode = 'P0001';
  end if;
  insert into public.olympiad_organizers (olympiad_id, user_id) values (oid, auth.uid()) on conflict do nothing;
  return oid;
end;
$$;

-- Inclui (p_in) ou tira uma turma em que o organizador é professor.
create function public.set_olympiad_class(oid uuid, cid uuid, p_in boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_organizer(oid) or not public.is_teacher(cid) then
    raise exception 'Só organizadores incluem turmas, e só as turmas em que são professores.';
  end if;
  if p_in then
    insert into public.olympiad_classes (olympiad_id, class_id, added_by) values (oid, cid, auth.uid()) on conflict do nothing;
  else
    delete from public.olympiad_classes where olympiad_id = oid and class_id = cid;
  end if;
end;
$$;

-- Cria (rid nulo) ou altera uma fase. p_answers: {"id-da-questão": índice da certa}.
create function public.save_round(oid uuid, rid uuid, p_title text, p_opens timestamptz, p_closes timestamptz, p_question_ids text[], p_answers jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.olympiads;
  old public.olympiad_rounds;
  qid text;
  new_id uuid;
begin
  select * into o from public.olympiads where id = oid;
  if not found or not public.is_organizer(oid) then
    raise exception 'Só organizadores montam as fases.';
  end if;
  if char_length(trim(coalesce(p_title, ''))) not between 1 and 140 then
    raise exception 'Dê um título à fase.';
  end if;
  if p_opens is null or p_closes is null or p_closes <= p_opens then
    raise exception 'A fase precisa fechar depois de abrir.';
  end if;
  if p_opens < o.starts_at or p_closes > o.ends_at then
    raise exception 'As datas da fase precisam ficar dentro das datas da olimpíada.';
  end if;
  if coalesce(cardinality(p_question_ids), 0) not between 1 and 30
    or (select count(distinct x) from unnest(p_question_ids) x) <> cardinality(p_question_ids) then
    raise exception 'Escolha de 1 a 30 questões, sem repetir.';
  end if;
  foreach qid in array p_question_ids loop
    if coalesce(p_answers ->> qid, '') !~ '^[0-4]$' then
      raise exception 'Falta a resposta certa de uma das questões.';
    end if;
  end loop;

  if rid is null then
    insert into public.olympiad_rounds (olympiad_id, title, position, opens_at, closes_at, question_ids, created_by)
    values (
      oid, trim(p_title),
      coalesce((select max(position) from public.olympiad_rounds where olympiad_id = oid), 0) + 1,
      p_opens, p_closes, p_question_ids, auth.uid()
    )
    returning id into new_id;
  else
    select * into old from public.olympiad_rounds where id = rid and olympiad_id = oid;
    if not found then
      raise exception 'Fase não encontrada nesta olimpíada.';
    end if;
    if old.question_ids <> p_question_ids and exists (select 1 from public.olympiad_answers where round_id = rid) then
      raise exception 'Esta fase já tem respostas: dá para mudar o título e as datas, mas não as questões.' using errcode = 'P0001';
    end if;
    update public.olympiad_rounds
    set title = trim(p_title), opens_at = p_opens, closes_at = p_closes, question_ids = p_question_ids
    where id = rid;
    new_id := rid;
  end if;
  insert into public.olympiad_round_keys (round_id, answers)
  values (new_id, (select jsonb_object_agg(x, (p_answers ->> x)::int) from unnest(p_question_ids) x))
  on conflict (round_id) do update set answers = excluded.answers;
  return new_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Funções chamadas pelo site: participação
-- ---------------------------------------------------------------------

-- Resposta de uma questão: devolve na hora se acertou e quantos pontos ganhou.
-- 100 por acerto + 20 por acerto seguido antes deste nesta fase (até +100).
create function public.answer_olympiad(rid uuid, qid text, p_choice integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.olympiad_rounds;
  cid uuid;
  key integer;
  hit boolean;
  combo integer := 0;
  prev record;
  pts integer;
begin
  select * into r from public.olympiad_rounds where id = rid;
  if not found then
    raise exception 'Fase não encontrada.';
  end if;
  cid := public.olympiad_student_class(r.olympiad_id, auth.uid());
  if cid is null then
    raise exception 'Só estudantes das turmas participantes jogam a olimpíada.';
  end if;
  if not public.has_consent(auth.uid()) then
    raise exception 'Aceite o termo de uso para participar.' using errcode = 'P0001';
  end if;
  if now() < r.opens_at or now() > r.closes_at then
    raise exception 'Esta fase não está aberta.' using errcode = 'P0001';
  end if;
  if not qid = any (r.question_ids) then
    raise exception 'Esta questão não é desta fase.';
  end if;
  if p_choice is null or p_choice not between 0 and 4 then
    raise exception 'Alternativa inválida.';
  end if;
  select (answers ->> qid)::int into key from public.olympiad_round_keys where round_id = rid;
  hit := p_choice = key;
  if hit then
    for prev in
      select correct from public.olympiad_answers
      where round_id = rid and student_id = auth.uid()
      order by answered_at desc
    loop
      exit when not prev.correct;
      combo := combo + 1;
    end loop;
  end if;
  pts := case when hit then 100 + least(combo, 5) * 20 else 0 end;
  begin
    insert into public.olympiad_answers (round_id, student_id, question_id, class_id, choice, correct, points)
    values (rid, auth.uid(), qid, cid, p_choice, hit, pts);
  exception when unique_violation then
    raise exception 'Você já respondeu esta questão.' using errcode = 'P0001';
  end;
  return jsonb_build_object('correct', hit, 'answer', key, 'points', pts, 'combo', case when hit then combo + 1 else 0 end);
end;
$$;

create function public.my_olympiads()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', o.id, 'title', o.title, 'description', o.description, 'starts_at', o.starts_at, 'ends_at', o.ends_at,
    'organizer', public.is_organizer(o.id),
    'classes', (select count(*) from public.olympiad_classes where olympiad_id = o.id),
    'rounds', (select count(*) from public.olympiad_rounds where olympiad_id = o.id)
  ) order by o.ends_at desc), '[]')
  from public.olympiads o
  where public.in_olympiad(o.id)
$$;

-- Tudo da página da olimpíada para quem está vendo.
create function public.olympiad_detail(oid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  o public.olympiads;
  org boolean;
  me uuid := auth.uid();
  student boolean;
begin
  select * into o from public.olympiads where id = oid;
  if not found or not public.in_olympiad(oid) then
    raise exception 'Você não participa desta olimpíada.';
  end if;
  org := public.is_organizer(oid);
  student := public.olympiad_student_class(oid, me) is not null;
  return jsonb_build_object(
    'id', o.id, 'title', o.title, 'description', o.description, 'starts_at', o.starts_at, 'ends_at', o.ends_at,
    'now', now(),
    'organizer', org,
    'creator', o.created_by = me,
    'code', case when org then (select code from public.olympiad_codes where olympiad_id = oid) end,
    'organizers', (
      select coalesce(jsonb_agg(public.display_name(p.full_name) order by g.added_at), '[]')
      from public.olympiad_organizers g join public.profiles p on p.id = g.user_id where g.olympiad_id = oid
    ),
    'classes', (
      select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'section', c.section, 'mine', public.is_teacher(c.id)) order by c.name), '[]')
      from public.olympiad_classes oc join public.classes c on c.id = oc.class_id where oc.olympiad_id = oid
    ),
    'rounds', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'title', r.title, 'position', r.position, 'opens_at', r.opens_at, 'closes_at', r.closes_at,
        'total', cardinality(r.question_ids),
        -- as questões só aparecem quando a fase abre (organizadores veem sempre)
        'question_ids', case when org or now() >= r.opens_at then to_jsonb(r.question_ids) end,
        'answered', (select count(*) from public.olympiad_answers a where a.round_id = r.id and a.student_id = me),
        'correct', (select count(*) from public.olympiad_answers a where a.round_id = r.id and a.student_id = me and a.correct),
        'points', (select coalesce(sum(points), 0) from public.olympiad_answers a where a.round_id = r.id and a.student_id = me),
        'players', case when org then (select count(distinct student_id) from public.olympiad_answers a where a.round_id = r.id) end
      ) order by r.position), '[]')
      from public.olympiad_rounds r where r.olympiad_id = oid
    ),
    'me', jsonb_build_object(
      'student', student,
      'consent', public.has_consent(me),
      'show_in_ranking', coalesce((select show_in_ranking from public.consents where user_id = me), false),
      'points', (
        select coalesce(sum(a.points), 0) from public.olympiad_answers a
        join public.olympiad_rounds r on r.id = a.round_id where r.olympiad_id = oid and a.student_id = me
      ),
      'streak', public.olympiad_streak(oid, me)
    )
  );
end;
$$;

-- Minhas respostas numa fase (para continuar de onde parei).
create function public.my_round_answers(rid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r public.olympiad_rounds;
begin
  select * into r from public.olympiad_rounds where id = rid;
  if not found or not public.in_olympiad(r.olympiad_id) then
    raise exception 'Você não participa desta olimpíada.';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('question_id', question_id, 'choice', choice, 'correct', correct, 'points', points) order by answered_at), '[]')
    from public.olympiad_answers where round_id = rid and student_id = auth.uid()
  );
end;
$$;

-- Ranking: estudantes (só os visíveis para quem está vendo) e turmas (todos contam).
create function public.olympiad_board(oid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.in_olympiad(oid) then
    raise exception 'Você não participa desta olimpíada.';
  end if;
  return jsonb_build_object(
    'students', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', public.display_name(p.full_name), 'class', c.name, 'points', t.points, 'correct', t.correct,
        'answered', t.answered, 'streak', public.olympiad_streak(oid, t.student_id), 'me', t.student_id = auth.uid(),
        -- visível só para si ou para o professor (o estudante não quis aparecer)
        'private', not exists (
          select 1 from public.consents k
          where k.user_id = t.student_id and k.show_in_ranking and k.terms_version = public.terms_version()
        )
      ) order by t.points desc, t.correct desc, public.display_name(p.full_name)), '[]')
      from (
        select a.student_id, sum(a.points)::int points, count(*) filter (where a.correct)::int correct, count(*)::int answered,
               public.olympiad_student_class(oid, a.student_id) class_id
        from public.olympiad_answers a join public.olympiad_rounds r on r.id = a.round_id
        where r.olympiad_id = oid
        group by a.student_id
      ) t
      join public.profiles p on p.id = t.student_id
      left join public.classes c on c.id = t.class_id
      where public.visible_student(oid, t.student_id)
    ),
    'classes', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', x.name, 'section', x.section, 'players', x.players, 'points', x.points,
        'average', case when x.players > 0 then round(x.points::numeric / x.players)::int else 0 end
      ) order by case when x.players > 0 then x.points::numeric / x.players else 0 end desc, x.name), '[]')
      from (
        select c.name, c.section,
               count(distinct a.student_id)::int players, coalesce(sum(a.points), 0)::int points
        from public.olympiad_classes oc
        join public.classes c on c.id = oc.class_id
        left join (
          select a.student_id, a.points, a.class_id
          from public.olympiad_answers a join public.olympiad_rounds r on r.id = a.round_id
          where r.olympiad_id = oid
        ) a on a.class_id = c.id
        where oc.olympiad_id = oid
        group by c.id, c.name, c.section
      ) x
    )
  );
end;
$$;

-- Mural de conquistas: quem terminou cada fase (só os visíveis para quem está vendo).
create function public.olympiad_feed(oid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.in_olympiad(oid) then
    raise exception 'Você não participa desta olimpíada.';
  end if;
  return (
    select coalesce(jsonb_agg(e order by e ->> 'at' desc), '[]')
    from (
      select jsonb_build_object(
        'name', public.display_name(p.full_name), 'class', c.name, 'round', r.title,
        'correct', count(*) filter (where a.correct), 'total', cardinality(r.question_ids),
        'points', sum(a.points), 'at', max(a.answered_at), 'me', a.student_id = auth.uid()
      ) e
      from public.olympiad_answers a
      join public.olympiad_rounds r on r.id = a.round_id
      join public.profiles p on p.id = a.student_id
      left join public.classes c on c.id = public.olympiad_student_class(oid, a.student_id)
      where r.olympiad_id = oid and public.visible_student(oid, a.student_id)
      group by a.round_id, a.student_id, r.title, r.question_ids, p.full_name, c.name
      having count(*) = cardinality(r.question_ids)
      order by max(a.answered_at) desc
      limit 60
    ) x
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Permissões das funções
-- ---------------------------------------------------------------------
revoke execute on function public.terms_version() from public, anon;
revoke execute on function public.has_consent(uuid) from public, anon;
revoke execute on function public.accept_terms(boolean, text, boolean) from public, anon;
revoke execute on function public.set_ranking_visibility(boolean) from public, anon;
revoke execute on function public.display_name(text) from public, anon;
revoke execute on function public.is_organizer(uuid) from public, anon;
revoke execute on function public.in_olympiad(uuid) from public, anon;
revoke execute on function public.olympiad_student_class(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.teaches_in_olympiad(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.olympiad_streak(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.visible_student(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.create_olympiad(text, text, timestamptz, timestamptz, uuid[]) from public, anon;
revoke execute on function public.update_olympiad(uuid, text, text, timestamptz, timestamptz) from public, anon;
revoke execute on function public.join_olympiad(text) from public, anon;
revoke execute on function public.set_olympiad_class(uuid, uuid, boolean) from public, anon;
revoke execute on function public.save_round(uuid, uuid, text, timestamptz, timestamptz, text[], jsonb) from public, anon;
revoke execute on function public.answer_olympiad(uuid, text, integer) from public, anon;
revoke execute on function public.my_olympiads() from public, anon;
revoke execute on function public.olympiad_detail(uuid) from public, anon;
revoke execute on function public.my_round_answers(uuid) from public, anon;
revoke execute on function public.olympiad_board(uuid) from public, anon;
revoke execute on function public.olympiad_feed(uuid) from public, anon;

grant execute on function public.terms_version() to authenticated;
grant execute on function public.is_organizer(uuid) to authenticated;
grant execute on function public.in_olympiad(uuid) to authenticated;
grant execute on function public.accept_terms(boolean, text, boolean) to authenticated;
grant execute on function public.set_ranking_visibility(boolean) to authenticated;
grant execute on function public.create_olympiad(text, text, timestamptz, timestamptz, uuid[]) to authenticated;
grant execute on function public.update_olympiad(uuid, text, text, timestamptz, timestamptz) to authenticated;
grant execute on function public.join_olympiad(text) to authenticated;
grant execute on function public.set_olympiad_class(uuid, uuid, boolean) to authenticated;
grant execute on function public.save_round(uuid, uuid, text, timestamptz, timestamptz, text[], jsonb) to authenticated;
grant execute on function public.answer_olympiad(uuid, text, integer) to authenticated;
grant execute on function public.my_olympiads() to authenticated;
grant execute on function public.olympiad_detail(uuid) to authenticated;
grant execute on function public.my_round_answers(uuid) to authenticated;
grant execute on function public.olympiad_board(uuid) to authenticated;
grant execute on function public.olympiad_feed(uuid) to authenticated;
