-- =====================================================================
-- PDEQ · Turmas, mural, atividades e acompanhamento
-- Rode este arquivo inteiro no SQL Editor do Supabase (uma vez).
--
-- Regras de acesso (RLS):
--   · cada pessoa só enxerga as turmas de que participa;
--   · só professores da turma veem notas de todos e e-mails dos alunos;
--   · a nota é calculada no servidor, a partir de um gabarito que alunos não leem.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Perfis (criados automaticamente no primeiro login com Google)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  avatar_url text,
  email text,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, avatar_url, email)
  values (
    new.id,
    left(coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(new.email, '@', 1),
      ''
    ), 120),
    new.raw_user_meta_data ->> 'avatar_url',
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Turmas e participantes
-- ---------------------------------------------------------------------
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  section text not null default '' check (char_length(section) <= 80),
  description text not null default '' check (char_length(description) <= 500),
  code text not null unique,
  owner_id uuid not null references public.profiles (id),
  students_can_post boolean not null default true,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.class_members (
  class_id uuid not null references public.classes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('teacher', 'student')),
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index class_members_user_idx on public.class_members (user_id);

-- Funções auxiliares das regras. São "security definer" para não entrar em
-- recursão com as próprias regras de class_members.
create function public.is_member(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.class_members
    where class_id = cid and user_id = auth.uid()
  );
$$;

create function public.is_teacher(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.class_members
    where class_id = cid and user_id = auth.uid() and role = 'teacher'
  );
$$;

create function public.shares_class_with(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.class_members a
    join public.class_members b on a.class_id = b.class_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- ---------------------------------------------------------------------
-- Mural: avisos e materiais, comentários e reações
-- ---------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('aviso', 'material')),
  title text not null default '' check (char_length(title) <= 140),
  body text not null default '' check (char_length(body) <= 5000),
  topic_id text check (topic_id is null or char_length(topic_id) <= 60),
  -- [{ "title": "...", "url": "https://..." }]
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 10),
  -- [{ "path": "<class_id>/...", "name": "...", "size": 123 }]
  attachments jsonb not null default '[]' check (jsonb_typeof(attachments) = 'array' and jsonb_array_length(attachments) <= 10),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  check (char_length(title) > 0 or char_length(body) > 0)
);
create index posts_class_idx on public.posts (class_id, created_at desc);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at);

create table public.post_reactions (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- 👍 curti · 💡 entendi · ❓ tenho dúvida · 🎉 comemorar
  emoji text not null check (emoji in ('👍', '💡', '❓', '🎉')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, emoji)
);

create function public.post_class(pid uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select class_id from public.posts where id = pid;
$$;

-- ---------------------------------------------------------------------
-- Atividades, gabaritos e entregas
-- ---------------------------------------------------------------------
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  instructions text not null default '' check (char_length(instructions) <= 3000),
  kind text not null check (kind in ('exercicios', 'simulado')),
  topic_ids text[] not null default '{}',
  -- Todos os alunos recebem as mesmas questões (os ids do banco de questões do site).
  question_ids text[] not null check (cardinality(question_ids) between 1 and 60),
  due_at timestamptz,
  allow_late boolean not null default true,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create index assignments_class_idx on public.assignments (class_id, created_at desc);

-- Gabarito: { "es-01": 2, "so-03": 0, ... } (índice da alternativa correta).
-- Só professores leem; a correção usa esta tabela dentro do servidor.
create table public.assignment_keys (
  assignment_id uuid primary key references public.assignments (id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers) = 'object')
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  -- [{ "questionId": "es-01", "chosen": 2 }]  (chosen = null se em branco)
  answers jsonb not null check (jsonb_typeof(answers) = 'array'),
  correct integer not null default 0,
  total integer not null default 0,
  score integer not null default 0,
  late boolean not null default false,
  submitted_at timestamptz not null default now(),
  unique (assignment_id, student_id)
);
create index submissions_class_idx on public.submissions (class_id);

-- Corrige no servidor e confere prazo. O aluno não consegue mandar a própria nota.
create function public.grade_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.assignments;
  key jsonb;
  item jsonb;
  n_correct integer := 0;
begin
  select * into a from public.assignments where id = new.assignment_id;
  if not found then
    raise exception 'Atividade não encontrada.';
  end if;

  new.class_id := a.class_id;
  new.submitted_at := now();
  new.late := a.due_at is not null and now() > a.due_at;

  if new.late and not a.allow_late then
    raise exception 'O prazo desta atividade terminou.' using errcode = 'P0001';
  end if;

  select answers into key from public.assignment_keys where assignment_id = a.id;
  key := coalesce(key, '{}'::jsonb);

  -- Só conta respostas das questões da atividade, uma vez cada.
  for item in
    select distinct on (e ->> 'questionId') e
    from jsonb_array_elements(new.answers) e
    where (e ->> 'questionId') = any (a.question_ids)
  loop
    if (item -> 'chosen') is not null
      and jsonb_typeof(item -> 'chosen') = 'number'
      and key ? (item ->> 'questionId')
      and (key ->> (item ->> 'questionId'))::int = (item ->> 'chosen')::int then
      n_correct := n_correct + 1;
    end if;
  end loop;

  new.total := cardinality(a.question_ids);
  new.correct := n_correct;
  new.score := round(100.0 * n_correct / greatest(new.total, 1));
  return new;
end;
$$;

create trigger grade_submission_trigger
  before insert on public.submissions
  for each row execute function public.grade_submission();

-- ---------------------------------------------------------------------
-- Funções chamadas pelo site
-- ---------------------------------------------------------------------
create function public.create_class(p_name text, p_section text default '', p_description text default '')
returns public.classes
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  new_code text;
  c public.classes;
begin
  if auth.uid() is null then
    raise exception 'Entre com sua conta para criar uma turma.';
  end if;
  loop
    new_code := '';
    for i in 1..7 loop
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.classes where code = new_code);
  end loop;

  insert into public.classes (name, section, description, code, owner_id)
  values (trim(p_name), trim(coalesce(p_section, '')), trim(coalesce(p_description, '')), new_code, auth.uid())
  returning * into c;

  insert into public.class_members (class_id, user_id, role) values (c.id, auth.uid(), 'teacher');
  return c;
end;
$$;

create function public.join_class(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid;
begin
  if auth.uid() is null then
    raise exception 'Entre com sua conta para participar de uma turma.';
  end if;
  select id into cid from public.classes
  where code = lower(trim(p_code)) and not archived;
  if cid is null then
    raise exception 'Nenhuma turma ativa com esse código.' using errcode = 'P0002';
  end if;
  insert into public.class_members (class_id, user_id, role)
  values (cid, auth.uid(), 'student')
  on conflict (class_id, user_id) do nothing;
  return cid;
end;
$$;

create function public.regenerate_class_code(cid uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  new_code text;
begin
  if not public.is_teacher(cid) then
    raise exception 'Só professores da turma podem trocar o código.';
  end if;
  loop
    new_code := '';
    for i in 1..7 loop
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.classes where code = new_code);
  end loop;
  update public.classes set code = new_code where id = cid;
  return new_code;
end;
$$;

-- Lista de pessoas da turma. O e-mail só aparece para professores.
create function public.class_roster(cid uuid)
returns table (user_id uuid, full_name text, avatar_url text, email text, role text, joined_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_member(cid) then
    raise exception 'Você não participa desta turma.';
  end if;
  return query
    select m.user_id, p.full_name, p.avatar_url,
           case when public.is_teacher(cid) then p.email else null end,
           m.role, m.joined_at
    from public.class_members m
    join public.profiles p on p.id = m.user_id
    where m.class_id = cid
    order by m.role desc, p.full_name;
end;
$$;

-- Cria a atividade e o gabarito juntos.
create function public.create_assignment(
  cid uuid,
  p_title text,
  p_instructions text,
  p_kind text,
  p_topic_ids text[],
  p_question_ids text[],
  p_answers jsonb,
  p_due_at timestamptz,
  p_allow_late boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  aid uuid;
begin
  if not public.is_teacher(cid) then
    raise exception 'Só professores da turma podem criar atividades.';
  end if;
  insert into public.assignments (class_id, title, instructions, kind, topic_ids, question_ids, due_at, allow_late, created_by)
  values (cid, trim(p_title), coalesce(p_instructions, ''), p_kind, coalesce(p_topic_ids, '{}'), p_question_ids, p_due_at, coalesce(p_allow_late, true), auth.uid())
  returning id into aid;
  insert into public.assignment_keys (assignment_id, answers) values (aid, p_answers);
  return aid;
end;
$$;

-- ---------------------------------------------------------------------
-- Regras de acesso (RLS)
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_reactions enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_keys enable row level security;
alter table public.submissions enable row level security;

-- perfis
create policy "ver o próprio perfil e colegas de turma" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.shares_class_with(id));
create policy "editar o próprio perfil" on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- turmas (criação só pela função create_class)
create policy "participantes veem a turma" on public.classes
  for select to authenticated using (public.is_member(id));
create policy "professores editam a turma" on public.classes
  for update to authenticated using (public.is_teacher(id)) with check (public.is_teacher(id));
create policy "dono apaga a turma" on public.classes
  for delete to authenticated using (owner_id = auth.uid());

-- participantes (entrada só pela função join_class)
create policy "participantes veem a lista" on public.class_members
  for select to authenticated using (public.is_member(class_id));
create policy "professores mudam papéis" on public.class_members
  for update to authenticated
  using (public.is_teacher(class_id) and user_id <> (select owner_id from public.classes where id = class_id))
  with check (public.is_teacher(class_id));
create policy "sair da turma ou remover aluno" on public.class_members
  for delete to authenticated
  using (
    user_id <> (select owner_id from public.classes where id = class_id)
    and (user_id = auth.uid() or public.is_teacher(class_id))
  );

-- mural
create policy "participantes leem o mural" on public.posts
  for select to authenticated using (public.is_member(class_id));
create policy "publicar no mural" on public.posts
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.is_member(class_id)
    and (not pinned or public.is_teacher(class_id))
    and (
      public.is_teacher(class_id)
      or (kind = 'aviso' and attachments = '[]'::jsonb
          and (select students_can_post from public.classes where id = class_id))
    )
  );
create policy "editar a própria publicação ou fixar" on public.posts
  for update to authenticated
  using (author_id = auth.uid() or public.is_teacher(class_id))
  with check (public.is_member(class_id) and (not pinned or public.is_teacher(class_id)));
create policy "apagar publicação" on public.posts
  for delete to authenticated
  using (author_id = auth.uid() or public.is_teacher(class_id));

create policy "participantes leem comentários" on public.comments
  for select to authenticated using (public.is_member(public.post_class(post_id)));
create policy "comentar" on public.comments
  for insert to authenticated
  with check (author_id = auth.uid() and public.is_member(public.post_class(post_id)));
create policy "apagar comentário" on public.comments
  for delete to authenticated
  using (author_id = auth.uid() or public.is_teacher(public.post_class(post_id)));

create policy "participantes veem reações" on public.post_reactions
  for select to authenticated using (public.is_member(public.post_class(post_id)));
create policy "reagir" on public.post_reactions
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(public.post_class(post_id)));
create policy "desfazer reação" on public.post_reactions
  for delete to authenticated using (user_id = auth.uid());

-- atividades (criação pela função create_assignment)
create policy "participantes veem atividades" on public.assignments
  for select to authenticated using (public.is_member(class_id));
create policy "professores editam atividades" on public.assignments
  for update to authenticated using (public.is_teacher(class_id)) with check (public.is_teacher(class_id));
create policy "professores apagam atividades" on public.assignments
  for delete to authenticated using (public.is_teacher(class_id));

create policy "professores leem o gabarito" on public.assignment_keys
  for select to authenticated
  using (public.is_teacher((select class_id from public.assignments where id = assignment_id)));

-- entregas
create policy "aluno vê a sua, professor vê todas" on public.submissions
  for select to authenticated
  using (student_id = auth.uid() or public.is_teacher(class_id));
create policy "aluno entrega a sua" on public.submissions
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and public.is_member((select class_id from public.assignments where id = assignment_id))
  );
create policy "professor libera nova entrega" on public.submissions
  for delete to authenticated using (public.is_teacher(class_id));

-- ---------------------------------------------------------------------
-- Permissões de tabela e coluna
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon, public;

revoke all on all tables in schema public from authenticated;

-- Leitura: as regras RLS decidem quais linhas.
grant select on public.classes, public.class_members, public.posts, public.comments,
  public.post_reactions, public.assignments, public.assignment_keys, public.submissions to authenticated;
-- E-mail do perfil só sai pela função class_roster (para professores).
grant select (id, full_name, avatar_url, created_at) on public.profiles to authenticated;

-- Escrita: só as colunas que fazem sentido editar. Criar turma, entrar em turma
-- e criar atividade acontecem pelas funções acima.
grant update (full_name) on public.profiles to authenticated;
grant update (name, section, description, students_can_post, archived) on public.classes to authenticated;
grant delete on public.classes to authenticated;
grant update (role) on public.class_members to authenticated;
grant delete on public.class_members to authenticated;
grant insert (class_id, author_id, kind, title, body, topic_id, links, attachments, pinned) on public.posts to authenticated;
grant update (title, body, topic_id, links, attachments, pinned, edited_at) on public.posts to authenticated;
grant delete on public.posts to authenticated;
grant insert (post_id, author_id, body) on public.comments to authenticated;
grant delete on public.comments to authenticated;
grant insert (post_id, user_id, emoji) on public.post_reactions to authenticated;
grant delete on public.post_reactions to authenticated;
grant update (title, instructions, due_at, allow_late) on public.assignments to authenticated;
grant delete on public.assignments to authenticated;
grant insert (assignment_id, student_id, answers) on public.submissions to authenticated;
grant delete on public.submissions to authenticated;

grant execute on function
  public.is_member(uuid),
  public.is_teacher(uuid),
  public.shares_class_with(uuid),
  public.post_class(uuid),
  public.create_class(text, text, text),
  public.join_class(text),
  public.regenerate_class_code(uuid),
  public.class_roster(uuid),
  public.create_assignment(uuid, text, text, text, text[], text[], jsonb, timestamptz, boolean)
to authenticated;

-- ---------------------------------------------------------------------
-- Tempo real para o mural
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.posts, public.comments, public.post_reactions, public.submissions;
  end if;
end;
$$;
