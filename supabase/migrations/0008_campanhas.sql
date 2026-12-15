-- =====================================================================
-- PDEQ · Campanhas (Semana da Química, seminários, ciclos de palestras)
-- Rode depois de 0007_olimpiadas.sql.
--
-- Campanha: evento com programação, organizado por professores para as
-- turmas participantes (só quem está nessas turmas vê). Cada atividade tem
-- tipo, horário, local, quem apresenta e, se quiser, número de vagas.
-- O estudante se inscreve nas atividades (sem choque de horário) até elas
-- começarem. O organizador faz a chamada perto do horário, inclusive de
-- quem apareceu sem se inscrever, e tira o relatório de horas por estudante.
-- =====================================================================

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '' check (char_length(description) <= 3000),
  place text not null default '' check (char_length(place) <= 200),
  starts_on date not null,
  ends_on date not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  check (ends_on - starts_on <= 60)
);

-- código para outro professor organizar junto (só organizadores leem)
create table public.campaign_codes (
  campaign_id uuid primary key references public.campaigns (id) on delete cascade,
  code text not null unique
);

create table public.campaign_organizers (
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (campaign_id, user_id)
);

create table public.campaign_classes (
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (campaign_id, class_id)
);

create table public.campaign_activities (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  kind text not null check (kind in ('palestra', 'oficina', 'seminario', 'minicurso', 'mesa', 'visita', 'outro')),
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '' check (char_length(description) <= 2000),
  speaker text not null default '' check (char_length(speaker) <= 200),
  place text not null default '' check (char_length(place) <= 200),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer check (capacity between 1 and 2000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '12 hours')
);
create index campaign_activities_idx on public.campaign_activities (campaign_id, starts_at);

-- inscrição e presença (walk_in: veio sem se inscrever, o organizador marcou)
create table public.campaign_signups (
  activity_id uuid not null references public.campaign_activities (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  class_id uuid references public.classes (id) on delete set null,
  signed_at timestamptz not null default now(),
  walk_in boolean not null default false,
  attended boolean not null default false,
  marked_by uuid references public.profiles (id) on delete set null,
  marked_at timestamptz,
  primary key (activity_id, student_id)
);
create index campaign_signups_student_idx on public.campaign_signups (student_id);

alter table public.campaigns enable row level security;
alter table public.campaign_codes enable row level security;
alter table public.campaign_organizers enable row level security;
alter table public.campaign_classes enable row level security;
alter table public.campaign_activities enable row level security;
alter table public.campaign_signups enable row level security;

revoke all on public.campaigns, public.campaign_codes, public.campaign_organizers, public.campaign_classes,
  public.campaign_activities, public.campaign_signups from anon, authenticated;
grant select, delete on public.campaigns to authenticated;
grant select on public.campaign_codes to authenticated;
grant select on public.campaign_organizers to authenticated;
grant select on public.campaign_classes to authenticated;
grant select, delete on public.campaign_activities to authenticated;
-- campaign_signups: nenhum acesso direto (só pelas funções abaixo).

create function public.is_campaign_organizer(camp uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.campaign_organizers where campaign_id = camp and user_id = auth.uid())
$$;

-- organiza ou está numa turma participante
create function public.in_campaign(camp uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_campaign_organizer(camp) or exists (
    select 1 from public.campaign_classes cc
    join public.class_members m on m.class_id = cc.class_id
    where cc.campaign_id = camp and m.user_id = auth.uid()
  )
$$;

-- turma pela qual o estudante participa (a primeira incluída, se forem várias)
create function public.campaign_student_class(camp uuid, uid uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cc.class_id from public.campaign_classes cc
  join public.class_members m on m.class_id = cc.class_id and m.user_id = uid and m.role = 'student'
  where cc.campaign_id = camp
  order by cc.added_at, cc.class_id
  limit 1
$$;

create policy "participantes veem a campanha" on public.campaigns
  for select to authenticated using (public.in_campaign(id));
create policy "quem criou apaga a campanha" on public.campaigns
  for delete to authenticated using (created_by = auth.uid());
create policy "organizadores veem o código" on public.campaign_codes
  for select to authenticated using (public.is_campaign_organizer(campaign_id));
create policy "participantes veem os organizadores" on public.campaign_organizers
  for select to authenticated using (public.in_campaign(campaign_id));
create policy "participantes veem as turmas" on public.campaign_classes
  for select to authenticated using (public.in_campaign(campaign_id));
create policy "participantes veem a programação" on public.campaign_activities
  for select to authenticated using (public.in_campaign(campaign_id));
create policy "organizadores apagam atividades" on public.campaign_activities
  for delete to authenticated using (public.is_campaign_organizer(campaign_id));

-- ---------------------------------------------------------------------
-- Organização
-- ---------------------------------------------------------------------
create function public.check_campaign_fields(p_title text, p_starts date, p_ends date)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if char_length(trim(coalesce(p_title, ''))) not between 1 and 140 then
    raise exception 'Dê um título à campanha.';
  end if;
  if p_starts is null or p_ends is null or p_ends < p_starts then
    raise exception 'O último dia precisa ser igual ou depois do primeiro.';
  end if;
  if p_ends - p_starts > 60 then
    raise exception 'Uma campanha dura no máximo 60 dias.';
  end if;
end;
$$;

create function public.create_campaign(p_title text, p_description text, p_place text, p_starts date, p_ends date, p_classes uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  new_code text;
  camp uuid;
  klass uuid;
begin
  if coalesce(cardinality(p_classes), 0) = 0 then
    raise exception 'Escolha pelo menos uma turma.';
  end if;
  foreach klass in array p_classes loop
    if not public.is_teacher(klass) then
      raise exception 'Você só pode incluir turmas em que é professor.';
    end if;
  end loop;
  perform public.check_campaign_fields(p_title, p_starts, p_ends);
  insert into public.campaigns (title, description, place, starts_on, ends_on, created_by)
  values (trim(p_title), left(trim(coalesce(p_description, '')), 3000), left(trim(coalesce(p_place, '')), 200), p_starts, p_ends, auth.uid())
  returning id into camp;
  insert into public.campaign_organizers (campaign_id, user_id) values (camp, auth.uid());
  insert into public.campaign_classes (campaign_id, class_id, added_by)
  select camp, c, auth.uid() from (select distinct unnest(p_classes) c) x;
  loop
    new_code := '';
    for i in 1..8 loop
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.campaign_codes where code = new_code);
  end loop;
  insert into public.campaign_codes (campaign_id, code) values (camp, new_code);
  return camp;
end;
$$;

create function public.update_campaign(camp uuid, p_title text, p_description text, p_place text, p_starts date, p_ends date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_campaign_organizer(camp) then
    raise exception 'Só organizadores alteram a campanha.';
  end if;
  perform public.check_campaign_fields(p_title, p_starts, p_ends);
  if exists (
    select 1 from public.campaign_activities
    where campaign_id = camp
      and (starts_at at time zone 'America/Fortaleza')::date not between p_starts and p_ends
  ) then
    raise exception 'Há atividades fora desses dias. Mude ou apague essas atividades antes.';
  end if;
  update public.campaigns
  set title = trim(p_title), description = left(trim(coalesce(p_description, '')), 3000),
      place = left(trim(coalesce(p_place, '')), 200), starts_on = p_starts, ends_on = p_ends
  where id = camp;
end;
$$;

-- Outro professor entra como organizador com o código.
create function public.join_campaign(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  camp uuid;
begin
  if not exists (select 1 from public.class_members where user_id = auth.uid() and role = 'teacher') then
    raise exception 'Só professores organizam campanhas.';
  end if;
  select campaign_id into camp from public.campaign_codes where code = lower(trim(coalesce(p_code, '')));
  if camp is null then
    raise exception 'Nenhuma campanha com esse código.' using errcode = 'P0001';
  end if;
  insert into public.campaign_organizers (campaign_id, user_id) values (camp, auth.uid()) on conflict do nothing;
  return camp;
end;
$$;

-- Inclui (p_in) ou tira uma turma em que o organizador é professor.
create function public.set_campaign_class(camp uuid, klass uuid, p_in boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_campaign_organizer(camp) then
    raise exception 'Só organizadores incluem turmas.';
  end if;
  if not public.is_teacher(klass) then
    raise exception 'Você só pode incluir turmas em que é professor.';
  end if;
  if p_in then
    insert into public.campaign_classes (campaign_id, class_id, added_by) values (camp, klass, auth.uid()) on conflict do nothing;
  else
    delete from public.campaign_classes where campaign_id = camp and class_id = klass;
  end if;
end;
$$;

-- Cria (aid nulo) ou altera uma atividade da programação.
create function public.save_activity(
  camp uuid, aid uuid, p_kind text, p_title text, p_description text, p_speaker text, p_place text,
  p_starts timestamptz, p_ends timestamptz, p_capacity integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.campaigns;
  taken integer;
  new_id uuid;
begin
  if not public.is_campaign_organizer(camp) then
    raise exception 'Só organizadores montam a programação.';
  end if;
  select * into c from public.campaigns where id = camp;
  if p_kind is null or p_kind not in ('palestra', 'oficina', 'seminario', 'minicurso', 'mesa', 'visita', 'outro') then
    raise exception 'Escolha o tipo da atividade.';
  end if;
  if char_length(trim(coalesce(p_title, ''))) not between 1 and 140 then
    raise exception 'Dê um título à atividade.';
  end if;
  if p_starts is null or p_ends is null or p_ends <= p_starts then
    raise exception 'O fim da atividade precisa ser depois do início.';
  end if;
  if p_ends - p_starts > interval '12 hours' then
    raise exception 'Uma atividade dura no máximo 12 horas.';
  end if;
  if (p_starts at time zone 'America/Fortaleza')::date not between c.starts_on and c.ends_on then
    raise exception 'A atividade precisa cair entre o primeiro e o último dia da campanha.';
  end if;
  if p_capacity is not null and p_capacity not between 1 and 2000 then
    raise exception 'As vagas vão de 1 a 2000 (ou deixe sem limite).';
  end if;
  if aid is null then
    insert into public.campaign_activities (campaign_id, kind, title, description, speaker, place, starts_at, ends_at, capacity, created_by)
    values (camp, p_kind, trim(p_title), left(trim(coalesce(p_description, '')), 2000), left(trim(coalesce(p_speaker, '')), 200),
            left(trim(coalesce(p_place, '')), 200), p_starts, p_ends, p_capacity, auth.uid())
    returning id into new_id;
    return new_id;
  end if;
  if not exists (select 1 from public.campaign_activities where id = aid and campaign_id = camp) then
    raise exception 'Atividade não encontrada.';
  end if;
  select count(*) into taken from public.campaign_signups where activity_id = aid and not walk_in;
  if p_capacity is not null and p_capacity < taken then
    raise exception 'Já há % inscritos: as vagas não podem ficar abaixo disso.', taken;
  end if;
  update public.campaign_activities
  set kind = p_kind, title = trim(p_title), description = left(trim(coalesce(p_description, '')), 2000),
      speaker = left(trim(coalesce(p_speaker, '')), 200), place = left(trim(coalesce(p_place, '')), 200),
      starts_at = p_starts, ends_at = p_ends, capacity = p_capacity
  where id = aid;
  return aid;
end;
$$;

-- ---------------------------------------------------------------------
-- Inscrição do estudante
-- ---------------------------------------------------------------------
create function public.signup_activity(aid uuid, p_in boolean)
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
  -- trava a atividade para contar as vagas sem corrida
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

-- ---------------------------------------------------------------------
-- Presença (organizadores)
-- ---------------------------------------------------------------------
create function public.set_attendance(aid uuid, uid uuid, p_present boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.campaign_activities;
  klass uuid;
begin
  select * into a from public.campaign_activities where id = aid;
  if not found or not public.is_campaign_organizer(a.campaign_id) then
    raise exception 'Só organizadores fazem a chamada.';
  end if;
  if now() < a.starts_at - interval '1 hour' then
    raise exception 'A chamada abre uma hora antes da atividade.';
  end if;
  klass := public.campaign_student_class(a.campaign_id, uid);
  if klass is null then
    raise exception 'Essa pessoa não é estudante de uma turma participante.';
  end if;
  if p_present then
    insert into public.campaign_signups (activity_id, student_id, class_id, walk_in, attended, marked_by, marked_at)
    values (aid, uid, klass, true, true, auth.uid(), now())
    on conflict (activity_id, student_id) do update set attended = true, marked_by = auth.uid(), marked_at = now();
  else
    -- quem veio sem inscrição sai da lista; quem se inscreveu fica como ausente
    delete from public.campaign_signups where activity_id = aid and student_id = uid and walk_in;
    update public.campaign_signups set attended = false, marked_by = auth.uid(), marked_at = now()
    where activity_id = aid and student_id = uid;
  end if;
end;
$$;

-- Lista de chamada: todos os estudantes das turmas participantes, inscritos primeiro.
create function public.activity_attendance(aid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  a public.campaign_activities;
begin
  select * into a from public.campaign_activities where id = aid;
  if not found or not public.is_campaign_organizer(a.campaign_id) then
    raise exception 'Só organizadores fazem a chamada.';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', x.user_id, 'name', x.full_name, 'class', x.class_name,
      'signed', x.signed, 'attended', x.attended
    ) order by x.signed desc, x.full_name), '[]')
    from (
      select distinct on (p.id) p.id user_id, p.full_name, k.name class_name,
        coalesce(s.walk_in = false, false) signed, coalesce(s.attended, false) attended
      from public.campaign_classes cc
      join public.class_members m on m.class_id = cc.class_id and m.role = 'student'
      join public.profiles p on p.id = m.user_id
      join public.classes k on k.id = cc.class_id
      left join public.campaign_signups s on s.activity_id = aid and s.student_id = p.id
      where cc.campaign_id = a.campaign_id
      order by p.id, cc.added_at, cc.class_id
    ) x
  );
end;
$$;

-- Relatório de horas por estudante (organizadores).
create function public.campaign_report(camp uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_campaign_organizer(camp) then
    raise exception 'Só organizadores veem o relatório.';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', x.full_name, 'class', x.class_name, 'signed', x.signed, 'attended', x.attended, 'minutes', x.minutes
    ) order by x.class_name, x.full_name), '[]')
    from (
      select distinct on (p.id) p.full_name, k.name class_name,
        (select count(*) from public.campaign_signups s join public.campaign_activities b on b.id = s.activity_id
          where b.campaign_id = camp and s.student_id = p.id and not s.walk_in) signed,
        (select count(*) from public.campaign_signups s join public.campaign_activities b on b.id = s.activity_id
          where b.campaign_id = camp and s.student_id = p.id and s.attended) attended,
        (select coalesce(sum(extract(epoch from b.ends_at - b.starts_at) / 60), 0)::int
          from public.campaign_signups s join public.campaign_activities b on b.id = s.activity_id
          where b.campaign_id = camp and s.student_id = p.id and s.attended) minutes
      from public.campaign_classes cc
      join public.class_members m on m.class_id = cc.class_id and m.role = 'student'
      join public.profiles p on p.id = m.user_id
      join public.classes k on k.id = cc.class_id
      where cc.campaign_id = camp
      order by p.id, cc.added_at, cc.class_id
    ) x
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Leitura
-- ---------------------------------------------------------------------
create function public.my_campaigns()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'title', c.title, 'description', c.description, 'place', c.place,
    'starts_on', c.starts_on, 'ends_on', c.ends_on,
    'organizer', public.is_campaign_organizer(c.id),
    'classes', (select count(*) from public.campaign_classes where campaign_id = c.id),
    'activities', (select count(*) from public.campaign_activities where campaign_id = c.id)
  ) order by c.ends_on desc), '[]')
  from public.campaigns c
  where public.in_campaign(c.id)
$$;

create function public.campaign_detail(camp uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.campaigns;
  org boolean;
  me uuid := auth.uid();
begin
  select * into c from public.campaigns where id = camp;
  if not found or not public.in_campaign(camp) then
    raise exception 'Você não participa desta campanha.';
  end if;
  org := public.is_campaign_organizer(camp);
  return jsonb_build_object(
    'id', c.id, 'title', c.title, 'description', c.description, 'place', c.place,
    'starts_on', c.starts_on, 'ends_on', c.ends_on,
    'now', now(),
    'organizer', org,
    'creator', c.created_by = me,
    'code', case when org then (select code from public.campaign_codes where campaign_id = camp) end,
    'organizers', (
      select coalesce(jsonb_agg(public.display_name(p.full_name) order by g.added_at), '[]')
      from public.campaign_organizers g join public.profiles p on p.id = g.user_id where g.campaign_id = camp
    ),
    'classes', (
      select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'section', k.section, 'mine', public.is_teacher(k.id)) order by k.name), '[]')
      from public.campaign_classes cc join public.classes k on k.id = cc.class_id where cc.campaign_id = camp
    ),
    'activities', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'kind', a.kind, 'title', a.title, 'description', a.description, 'speaker', a.speaker,
        'place', a.place, 'starts_at', a.starts_at, 'ends_at', a.ends_at, 'capacity', a.capacity,
        'taken', (select count(*) from public.campaign_signups s where s.activity_id = a.id and not s.walk_in),
        'signed', exists (select 1 from public.campaign_signups s where s.activity_id = a.id and s.student_id = me and not s.walk_in),
        'attended', exists (select 1 from public.campaign_signups s where s.activity_id = a.id and s.student_id = me and s.attended),
        'present', case when org then (select count(*) from public.campaign_signups s where s.activity_id = a.id and s.attended) end
      ) order by a.starts_at, a.title), '[]')
      from public.campaign_activities a where a.campaign_id = camp
    ),
    'me', jsonb_build_object(
      'student', public.campaign_student_class(camp, me) is not null,
      'minutes', (
        select coalesce(sum(extract(epoch from a.ends_at - a.starts_at) / 60), 0)::int
        from public.campaign_signups s join public.campaign_activities a on a.id = s.activity_id
        where a.campaign_id = camp and s.student_id = me and s.attended
      )
    )
  );
end;
$$;

revoke execute on function public.is_campaign_organizer(uuid) from public, anon;
revoke execute on function public.in_campaign(uuid) from public, anon;
revoke execute on function public.campaign_student_class(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.check_campaign_fields(text, date, date) from public, anon, authenticated;
revoke execute on function public.create_campaign(text, text, text, date, date, uuid[]) from public, anon;
revoke execute on function public.update_campaign(uuid, text, text, text, date, date) from public, anon;
revoke execute on function public.join_campaign(text) from public, anon;
revoke execute on function public.set_campaign_class(uuid, uuid, boolean) from public, anon;
revoke execute on function public.save_activity(uuid, uuid, text, text, text, text, text, timestamptz, timestamptz, integer) from public, anon;
revoke execute on function public.signup_activity(uuid, boolean) from public, anon;
revoke execute on function public.set_attendance(uuid, uuid, boolean) from public, anon;
revoke execute on function public.activity_attendance(uuid) from public, anon;
revoke execute on function public.campaign_report(uuid) from public, anon;
revoke execute on function public.my_campaigns() from public, anon;
revoke execute on function public.campaign_detail(uuid) from public, anon;
grant execute on function public.is_campaign_organizer(uuid) to authenticated;
grant execute on function public.in_campaign(uuid) to authenticated;
grant execute on function public.create_campaign(text, text, text, date, date, uuid[]) to authenticated;
grant execute on function public.update_campaign(uuid, text, text, text, date, date) to authenticated;
grant execute on function public.join_campaign(text) to authenticated;
grant execute on function public.set_campaign_class(uuid, uuid, boolean) to authenticated;
grant execute on function public.save_activity(uuid, uuid, text, text, text, text, text, timestamptz, timestamptz, integer) to authenticated;
grant execute on function public.signup_activity(uuid, boolean) to authenticated;
grant execute on function public.set_attendance(uuid, uuid, boolean) to authenticated;
grant execute on function public.activity_attendance(uuid) to authenticated;
grant execute on function public.campaign_report(uuid) to authenticated;
grant execute on function public.my_campaigns() to authenticated;
grant execute on function public.campaign_detail(uuid) to authenticated;
