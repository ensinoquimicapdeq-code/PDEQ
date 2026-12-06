-- =====================================================================
-- PDEQ · Cadastro com e-mail e senha (sem login Google)
-- Rode depois de 0001 e 0002, no SQL Editor do Supabase (uma vez).
--
-- O formulário de criar conta manda, junto com e-mail e senha:
--   full_name · phone · class_id (a turma escolhida, ou vazio para professores)
-- O gatilho abaixo cria o perfil e, se veio uma turma ativa, já coloca a
-- pessoa nela como estudante.
-- =====================================================================

alter table public.profiles
  add column phone text check (phone is null or phone ~ '^[0-9]{10,13}$');

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  digits text := regexp_replace(coalesce(meta ->> 'phone', ''), '[^0-9]', '', 'g');
  chosen uuid;
begin
  insert into public.profiles (id, full_name, avatar_url, email, phone)
  values (
    new.id,
    left(trim(coalesce(
      nullif(trim(meta ->> 'full_name'), ''),
      nullif(trim(meta ->> 'name'), ''),
      split_part(new.email, '@', 1),
      ''
    )), 120),
    meta ->> 'avatar_url',
    new.email,
    case when digits ~ '^[0-9]{10,13}$' then digits end
  )
  on conflict (id) do nothing;

  -- Turma escolhida no cadastro: só turmas ativas; valor inválido é ignorado.
  if coalesce(meta ->> 'class_id', '') ~ '^[0-9a-fA-F-]{36}$' then
    select id into chosen from public.classes
    where id = (meta ->> 'class_id')::uuid and not archived;
    if chosen is not null then
      insert into public.class_members (class_id, user_id, role)
      values (chosen, new.id, 'student')
      on conflict (class_id, user_id) do nothing;
    end if;
  end if;
  return new;
end;
$$;

-- Lista de turmas ativas para o campo "Turma" do cadastro (antes do login).
-- Mostra só nome e complemento; o código da turma continua secreto.
create function public.signup_classes()
returns table (id uuid, name text, section text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.section
  from public.classes c
  where not c.archived
  order by c.name, c.section;
$$;

-- A lista de pessoas passa a trazer o telefone (só para professores).
drop function public.class_roster(uuid);
create function public.class_roster(cid uuid)
returns table (user_id uuid, full_name text, avatar_url text, email text, phone text, role text, joined_at timestamptz)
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
           case when public.is_teacher(cid) then p.phone else null end,
           m.role, m.joined_at
    from public.class_members m
    join public.profiles p on p.id = m.user_id
    where m.class_id = cid
    order by m.role desc, p.full_name;
end;
$$;

-- O próprio telefone pode ser corrigido; ninguém mais o lê pela tabela.
grant update (phone) on public.profiles to authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.signup_classes() from public;
revoke all on function public.class_roster(uuid) from public, anon;
grant execute on function public.signup_classes() to anon, authenticated;
grant execute on function public.class_roster(uuid) to authenticated;
