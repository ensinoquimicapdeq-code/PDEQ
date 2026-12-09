-- =====================================================================
-- PDEQ · Tarefas no estilo do Classroom
-- Rode depois de 0003_cadastro_email.sql.
--
-- Além das listas e simulados com questões da plataforma, o professor pode
-- passar uma "tarefa": orientações com arquivos e links, sem questões.
-- O aluno entrega com arquivos, links e um comentário; o professor dá a nota
-- (0 a 100) e um retorno. Enquanto não há nota, o aluno pode cancelar o envio.
-- =====================================================================

-- ---------- atividades ----------
alter table public.assignments drop constraint assignments_kind_check;
alter table public.assignments
  add constraint assignments_kind_check check (kind in ('exercicios', 'simulado', 'tarefa'));

alter table public.assignments drop constraint assignments_question_ids_check;
alter table public.assignments
  add constraint assignments_question_ids_check check (
    (kind = 'tarefa' and cardinality(question_ids) = 0)
    or (kind <> 'tarefa' and cardinality(question_ids) between 1 and 60)
  );

alter table public.assignments
  add column links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 10),
  add column attachments jsonb not null default '[]' check (jsonb_typeof(attachments) = 'array' and jsonb_array_length(attachments) <= 10);

-- ---------- entregas ----------
-- Tarefa entregue e ainda sem nota: score fica vazio.
alter table public.submissions alter column score drop not null;
alter table public.submissions
  add column note text not null default '' check (char_length(note) <= 3000),
  add column links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 10),
  add column attachments jsonb not null default '[]' check (jsonb_typeof(attachments) = 'array' and jsonb_array_length(attachments) <= 10),
  add column feedback text not null default '' check (char_length(feedback) <= 3000),
  add column graded_at timestamptz;

grant insert (note, links, attachments) on public.submissions to authenticated;

-- Correção: listas e simulados continuam automáticos; tarefa espera a nota do professor.
create or replace function public.grade_submission()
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
  new.feedback := '';
  new.graded_at := null;

  if new.late and not a.allow_late then
    raise exception 'O prazo desta atividade terminou.' using errcode = 'P0001';
  end if;

  if a.kind = 'tarefa' then
    -- Arquivos só da pasta de entregas do próprio aluno.
    if exists (
      select 1 from jsonb_array_elements(new.attachments) f
      where (f ->> 'path') is null
        or not starts_with(f ->> 'path', a.class_id::text || '/entregas/' || new.student_id::text || '/')
    ) then
      raise exception 'Arquivo de entrega inválido.';
    end if;
    if trim(new.note) = '' and jsonb_array_length(new.links) = 0 and jsonb_array_length(new.attachments) = 0 then
      raise exception 'Anexe um arquivo, um link ou escreva um comentário.';
    end if;
    new.answers := '[]'::jsonb;
    new.correct := 0;
    new.total := 0;
    new.score := null;
    return new;
  end if;

  new.note := '';
  new.links := '[]'::jsonb;
  new.attachments := '[]'::jsonb;

  select answers into key from public.assignment_keys where assignment_id = a.id;
  key := coalesce(key, '{}'::jsonb);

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

-- ---------- funções ----------
create function public.create_task(
  cid uuid,
  p_title text,
  p_instructions text,
  p_topic_ids text[],
  p_links jsonb,
  p_attachments jsonb,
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
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_attachments, '[]'::jsonb)) f
    where (f ->> 'path') is null or not starts_with(f ->> 'path', cid::text || '/')
  ) then
    raise exception 'Arquivo fora da pasta da turma.';
  end if;
  insert into public.assignments (class_id, title, instructions, kind, topic_ids, question_ids, links, attachments, due_at, allow_late, created_by)
  values (
    cid, trim(p_title), coalesce(p_instructions, ''), 'tarefa', coalesce(p_topic_ids, '{}'), '{}',
    coalesce(p_links, '[]'::jsonb), coalesce(p_attachments, '[]'::jsonb), p_due_at, coalesce(p_allow_late, true), auth.uid()
  )
  returning id into aid;
  return aid;
end;
$$;

create function public.grade_task(sid uuid, p_score integer, p_feedback text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.submissions;
begin
  select * into s from public.submissions where id = sid;
  if not found or not public.is_teacher(s.class_id) then
    raise exception 'Só professores da turma podem dar nota.';
  end if;
  if (select kind from public.assignments where id = s.assignment_id) <> 'tarefa' then
    raise exception 'Listas e simulados são corrigidos automaticamente.';
  end if;
  if p_score is null or p_score < 0 or p_score > 100 then
    raise exception 'A nota vai de 0 a 100.';
  end if;
  update public.submissions
  set score = p_score, feedback = left(coalesce(p_feedback, ''), 3000), graded_at = now()
  where id = sid;
end;
$$;

revoke execute on function public.create_task(uuid, text, text, text[], jsonb, jsonb, timestamptz, boolean) from public, anon;
revoke execute on function public.grade_task(uuid, integer, text) from public, anon;
grant execute on function public.create_task(uuid, text, text, text[], jsonb, jsonb, timestamptz, boolean) to authenticated;
grant execute on function public.grade_task(uuid, integer, text) to authenticated;

-- Aluno cancela o envio de uma tarefa enquanto ela não tem nota.
create policy "aluno cancela tarefa sem nota" on public.submissions
  for delete to authenticated
  using (
    student_id = auth.uid()
    and graded_at is null
    and (select kind from public.assignments where id = assignment_id) = 'tarefa'
  );

-- ---------- arquivos das entregas ----------
-- Pasta <turma>/entregas/<aluno>/...: só o aluno dono e os professores da turma veem.
drop policy "participantes baixam materiais" on storage.objects;
create policy "participantes baixam materiais" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'materiais'
    and public.is_member(public.storage_class_id(name))
    and (
      split_part(name, '/', 2) <> 'entregas'
      or split_part(name, '/', 3) = auth.uid()::text
      or public.is_teacher(public.storage_class_id(name))
    )
  );

create policy "alunos enviam arquivos da entrega" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'materiais'
    and split_part(name, '/', 2) = 'entregas'
    and split_part(name, '/', 3) = auth.uid()::text
    and public.is_member(public.storage_class_id(name))
  );

create policy "alunos apagam arquivos da entrega" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'materiais'
    and split_part(name, '/', 2) = 'entregas'
    and split_part(name, '/', 3) = auth.uid()::text
  );
