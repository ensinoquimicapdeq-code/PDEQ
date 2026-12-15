-- =====================================================================
-- PDEQ · Avaliação da aula e opinião da semana
-- Rode depois de 0004_tarefas.sql.
--
-- O aluno avalia cada aula e dá a opinião da semana SEM se identificar:
--   * lesson_votes guarda só QUE o aluno votou (para votar uma vez);
--   * lesson_feedback guarda O QUE foi respondido, sem aluno e sem horário.
-- Ninguém lê as duas tabelas direto: o professor recebe só o resumo
-- (lesson_results), e só a partir de 3 respostas.
-- O professor faz a autoavaliação da aula e avalia a turma (só professores leem).
-- =====================================================================

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  -- aula: o professor pede a avaliação; semana: criada sozinha no primeiro voto da semana
  kind text not null check (kind in ('aula', 'semana')),
  title text not null check (char_length(title) between 1 and 140),
  held_on date not null,
  closes_at timestamptz not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index lessons_class_idx on public.lessons (class_id, held_on desc);
create unique index lessons_one_week on public.lessons (class_id, held_on) where kind = 'semana';

create table public.lesson_votes (
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  primary key (lesson_id, student_id)
);

-- Sem aluno e sem data: não dá para ligar a resposta a quem votou.
create table public.lesson_feedback (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  ratings jsonb not null check (jsonb_typeof(ratings) = 'object'),
  comment text not null default '' check (char_length(comment) <= 1000)
);

create table public.lesson_teacher_notes (
  lesson_id uuid primary key references public.lessons (id) on delete cascade,
  self_ratings jsonb not null default '{}' check (jsonb_typeof(self_ratings) = 'object'),
  class_ratings jsonb not null default '{}' check (jsonb_typeof(class_ratings) = 'object'),
  note text not null default '' check (char_length(note) <= 3000),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.lessons enable row level security;
alter table public.lesson_votes enable row level security;
alter table public.lesson_feedback enable row level security;
alter table public.lesson_teacher_notes enable row level security;

revoke all on public.lessons, public.lesson_votes, public.lesson_feedback, public.lesson_teacher_notes from anon, authenticated;
grant select on public.lessons to authenticated;
grant delete on public.lessons to authenticated;
grant select on public.lesson_votes to authenticated;
grant select on public.lesson_teacher_notes to authenticated;
-- lesson_feedback: nenhum acesso direto.

create policy "participantes veem as avaliações da turma" on public.lessons
  for select to authenticated using (public.is_member(class_id));
create policy "professores apagam avaliações" on public.lessons
  for delete to authenticated using (public.is_teacher(class_id));
create policy "aluno vê os próprios votos" on public.lesson_votes
  for select to authenticated using (student_id = auth.uid());
create policy "professores leem a autoavaliação" on public.lesson_teacher_notes
  for select to authenticated
  using (public.is_teacher((select class_id from public.lessons where id = lesson_id)));

-- ---------------------------------------------------------------------
-- Critérios (1 a 5)
-- ---------------------------------------------------------------------
create function public.valid_ratings(r jsonb, keys text[], required boolean)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    -- nenhuma chave fora da lista
    not exists (select 1 from jsonb_object_keys(r) k where k <> all (keys))
    -- todas as notas inteiras de 1 a 5
    and not exists (
      select 1 from jsonb_each(r) e
      where jsonb_typeof(e.value) <> 'number' or (e.value)::text !~ '^[1-5]$'
    )
    and (not required or (select count(*) from jsonb_object_keys(r)) = cardinality(keys));
$$;

create function public.local_today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'America/Fortaleza')::date $$;

-- ---------------------------------------------------------------------
-- Funções chamadas pelo site
-- ---------------------------------------------------------------------
create function public.create_lesson(cid uuid, p_title text, p_held_on date)
returns public.lessons
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.lessons;
begin
  if not public.is_teacher(cid) then
    raise exception 'Só professores da turma podem pedir avaliação.';
  end if;
  insert into public.lessons (class_id, kind, title, held_on, closes_at, created_by)
  values (cid, 'aula', trim(p_title), coalesce(p_held_on, public.local_today()), now() + interval '7 days', auth.uid())
  returning * into l;
  return l;
end;
$$;

create function public.submit_lesson_feedback(lid uuid, p_ratings jsonb, p_comment text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.lessons;
begin
  select * into l from public.lessons where id = lid;
  if not found or not public.is_member(l.class_id) or public.is_teacher(l.class_id) then
    raise exception 'Só estudantes da turma avaliam a aula.';
  end if;
  if now() > l.closes_at then
    raise exception 'A avaliação desta aula já foi encerrada.' using errcode = 'P0001';
  end if;
  if not public.valid_ratings(p_ratings, case l.kind when 'aula' then array['clareza', 'interesse', 'ritmo'] else array['geral'] end, true) then
    raise exception 'Responda todos os itens com notas de 1 a 5.';
  end if;
  begin
    insert into public.lesson_votes (lesson_id, student_id) values (lid, auth.uid());
  exception when unique_violation then
    raise exception 'Você já respondeu esta avaliação.' using errcode = 'P0001';
  end;
  insert into public.lesson_feedback (lesson_id, ratings, comment)
  values (lid, p_ratings, left(trim(coalesce(p_comment, '')), 1000));
end;
$$;

-- Opinião da semana: a rodada da semana (segunda a domingo) nasce no primeiro voto.
create function public.submit_week_feedback(cid uuid, p_ratings jsonb, p_comment text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  monday date := date_trunc('week', public.local_today())::date;
  lid uuid;
begin
  if not public.is_member(cid) or public.is_teacher(cid) then
    raise exception 'Só estudantes da turma dão a opinião da semana.';
  end if;
  insert into public.lessons (class_id, kind, title, held_on, closes_at)
  values (cid, 'semana', 'Semana de ' || to_char(monday, 'DD/MM'), monday, (monday + 7)::timestamp at time zone 'America/Fortaleza')
  on conflict (class_id, held_on) where kind = 'semana' do nothing;
  select id into lid from public.lessons where class_id = cid and kind = 'semana' and held_on = monday;
  perform public.submit_lesson_feedback(lid, p_ratings, p_comment);
  return lid;
end;
$$;

-- Resumo para o professor. Com menos de 3 respostas, só a contagem.
create function public.lesson_results(lid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  l public.lessons;
  n integer;
  students integer;
  result jsonb;
begin
  select * into l from public.lessons where id = lid;
  if not found or not public.is_teacher(l.class_id) then
    raise exception 'Só professores da turma veem o resultado.';
  end if;
  select count(*) into n from public.lesson_feedback where lesson_id = lid;
  select count(*) into students from public.class_members where class_id = l.class_id and role = 'student';
  result := jsonb_build_object('responses', n, 'students', students, 'averages', null, 'distribution', null, 'comments', null);
  if n < 3 then
    return result;
  end if;
  return result || jsonb_build_object(
    'averages', (
      select jsonb_object_agg(k, a)
      from (
        select e.key k, round(avg((e.value)::numeric), 1) a
        from public.lesson_feedback f, jsonb_each(f.ratings) e
        where f.lesson_id = lid
        group by e.key
      ) x
    ),
    'distribution', (
      select jsonb_object_agg(k, counts)
      from (
        select k, jsonb_build_array(
          count(*) filter (where v = 1), count(*) filter (where v = 2), count(*) filter (where v = 3),
          count(*) filter (where v = 4), count(*) filter (where v = 5)
        ) counts
        from (select e.key k, (e.value)::int v from public.lesson_feedback f, jsonb_each(f.ratings) e where f.lesson_id = lid) x
        group by k
      ) y
    ),
    -- em ordem alfabética, para não seguir a ordem de chegada
    'comments', coalesce((
      select jsonb_agg(comment order by comment)
      from public.lesson_feedback where lesson_id = lid and comment <> ''
    ), '[]'::jsonb)
  );
end;
$$;

create function public.save_teacher_notes(lid uuid, p_self jsonb, p_class jsonb, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid;
begin
  select class_id into cid from public.lessons where id = lid;
  if cid is null or not public.is_teacher(cid) then
    raise exception 'Só professores da turma fazem a autoavaliação.';
  end if;
  if not public.valid_ratings(coalesce(p_self, '{}'), array['planejamento', 'explicacao', 'tempo'], false)
    or not public.valid_ratings(coalesce(p_class, '{}'), array['participacao', 'atencao', 'aprendizagem'], false) then
    raise exception 'Use notas de 1 a 5.';
  end if;
  insert into public.lesson_teacher_notes (lesson_id, self_ratings, class_ratings, note, updated_by, updated_at)
  values (lid, coalesce(p_self, '{}'), coalesce(p_class, '{}'), left(coalesce(p_note, ''), 3000), auth.uid(), now())
  on conflict (lesson_id) do update
    set self_ratings = excluded.self_ratings, class_ratings = excluded.class_ratings, note = excluded.note,
        updated_by = excluded.updated_by, updated_at = excluded.updated_at;
end;
$$;

revoke execute on function public.valid_ratings(jsonb, text[], boolean) from public, anon;
revoke execute on function public.local_today() from public, anon;
revoke execute on function public.create_lesson(uuid, text, date) from public, anon;
revoke execute on function public.submit_lesson_feedback(uuid, jsonb, text) from public, anon;
revoke execute on function public.submit_week_feedback(uuid, jsonb, text) from public, anon;
revoke execute on function public.lesson_results(uuid) from public, anon;
revoke execute on function public.save_teacher_notes(uuid, jsonb, jsonb, text) from public, anon;
grant execute on function public.create_lesson(uuid, text, date) to authenticated;
grant execute on function public.submit_lesson_feedback(uuid, jsonb, text) to authenticated;
grant execute on function public.submit_week_feedback(uuid, jsonb, text) to authenticated;
grant execute on function public.lesson_results(uuid) to authenticated;
grant execute on function public.save_teacher_notes(uuid, jsonb, jsonb, text) to authenticated;
