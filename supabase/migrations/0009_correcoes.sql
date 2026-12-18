-- =====================================================================
-- PDEQ · Correções de segurança e de regras encontradas na revisão
-- Rode depois de 0008_campanhas.sql.
-- =====================================================================

-- 1. Olimpíada: as questões de uma fase futura só saem por olympiad_detail
--    (que as esconde até a fase abrir). Ler a tabela direto fica só para organizadores.
drop policy "participantes veem as fases" on public.olympiad_rounds;
create policy "organizadores veem as fases" on public.olympiad_rounds
  for select to authenticated using (public.is_organizer(olympiad_id));

-- 2. Olimpíada: depois que alguém respondeu, o gabarito da fase não muda
--    (os pontos já dados ficariam incoerentes com os novos).
create function public.lock_round_key()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.answers is distinct from old.answers
     and exists (select 1 from public.olympiad_answers where round_id = old.round_id) then
    raise exception 'Esta fase já tem respostas: o gabarito não muda mais.';
  end if;
  return new;
end;
$$;
create trigger olympiad_round_keys_lock
  before update on public.olympiad_round_keys
  for each row execute function public.lock_round_key();

-- 3. Olimpíada: encurtar as datas não pode deixar fase de fora (ela continuaria jogável).
create or replace function public.update_olympiad(oid uuid, p_title text, p_description text, p_starts timestamptz, p_ends timestamptz)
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
  if exists (select 1 from public.olympiad_rounds where olympiad_id = oid and (opens_at < p_starts or closes_at > p_ends)) then
    raise exception 'Há fases fora dessas datas. Mude as datas das fases antes.';
  end if;
  update public.olympiads
  set title = trim(p_title), description = left(trim(coalesce(p_description, '')), 2000), starts_at = p_starts, ends_at = p_ends
  where id = oid;
end;
$$;

-- 4. Termo de uso: has_consent é só para uso interno (não revela o aceite de outras pessoas).
revoke execute on function public.has_consent(uuid) from authenticated;

-- 5. Campanha: quem já teve a presença marcada não apaga a inscrição (e a presença) cancelando.
--    Duas inscrições ao mesmo tempo do mesmo estudante não furam a regra de choque de horário.
create or replace function public.signup_activity(aid uuid, p_in boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.campaign_activities;
  klass uuid;
  taken integer;
  clash text;
begin
  -- uma inscrição por vez para cada estudante, e trava a atividade para contar as vagas
  perform pg_advisory_xact_lock(hashtext('pdeq-signup-' || auth.uid()::text));
  select * into a from public.campaign_activities where id = aid for update;
  if not found or not public.in_campaign(a.campaign_id) then
    raise exception 'Você não participa desta campanha.';
  end if;
  klass := public.campaign_student_class(a.campaign_id, auth.uid());
  if klass is null then
    raise exception 'Só estudantes das turmas participantes se inscrevem.';
  end if;
  if now() >= a.starts_at then
    raise exception 'A atividade já começou: a inscrição fechou.';
  end if;
  if not p_in then
    if exists (select 1 from public.campaign_signups where activity_id = aid and student_id = auth.uid() and attended) then
      raise exception 'Sua presença já foi marcada: a inscrição não pode mais ser cancelada.';
    end if;
    delete from public.campaign_signups where activity_id = aid and student_id = auth.uid();
    return;
  end if;
  if exists (select 1 from public.campaign_signups where activity_id = aid and student_id = auth.uid()) then
    return;
  end if;
  if a.capacity is not null then
    select count(*) into taken from public.campaign_signups where activity_id = aid and not walk_in;
    if taken >= a.capacity then
      raise exception 'As vagas desta atividade acabaram.';
    end if;
  end if;
  select b.title into clash
  from public.campaign_signups s join public.campaign_activities b on b.id = s.activity_id
  where s.student_id = auth.uid() and b.campaign_id = a.campaign_id and b.id <> aid
    and b.starts_at < a.ends_at and a.starts_at < b.ends_at
  limit 1;
  if clash is not null then
    raise exception 'Você já está inscrito em "%" nesse horário.', clash;
  end if;
  insert into public.campaign_signups (activity_id, student_id, class_id) values (aid, auth.uid(), klass);
end;
$$;

-- 6. Mural: editar segue as mesmas regras de publicar (estudante não anexa arquivo
--    nem edita quando o professor fechou o mural para estudantes).
drop policy "editar a própria publicação ou fixar" on public.posts;
create policy "editar a própria publicação ou fixar" on public.posts
  for update to authenticated
  using (author_id = auth.uid() or public.is_teacher(class_id))
  with check (
    public.is_teacher(class_id)
    or (
      author_id = auth.uid()
      and public.is_member(class_id)
      and not pinned
      and kind = 'aviso'
      and attachments = '[]'::jsonb
      and (select students_can_post from public.classes where id = class_id)
    )
  );

-- 7. Entregas: depois da nota, o estudante não apaga o arquivo que entregou.
drop policy "alunos apagam arquivos da entrega" on storage.objects;
create policy "alunos apagam arquivos da entrega" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'materiais'
    and split_part(name, '/', 2) = 'entregas'
    and split_part(name, '/', 3) = auth.uid()::text
    and not exists (
      select 1 from public.submissions s
      where s.student_id = auth.uid()
        and s.graded_at is not null
        and s.attachments @> jsonb_build_array(jsonb_build_object('path', name))
    )
  );

-- 8. Atividades: gabarito só com alternativas válidas (0 a 4). Um valor estranho
--    travava a entrega de todos os estudantes. Vale para as atividades novas.
create function public.valid_answer_key(k jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(k) = 'object'
    and not exists (select 1 from jsonb_each(k) e where jsonb_typeof(e.value) <> 'number' or e.value::text !~ '^[0-4]$')
$$;
alter table public.assignment_keys
  add constraint assignment_keys_valid check (public.valid_answer_key(answers)) not valid;

-- 9. Apagar a conta de um professor não pode travar por causa das atividades que ele criou.
alter table public.assignments alter column created_by drop not null;
alter table public.assignments drop constraint assignments_created_by_fkey;
alter table public.assignments
  add constraint assignments_created_by_fkey foreign key (created_by) references public.profiles (id) on delete set null;
