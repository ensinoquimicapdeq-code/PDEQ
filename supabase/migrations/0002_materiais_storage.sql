-- =====================================================================
-- PDEQ · Arquivos de materiais (PDFs, imagens, planilhas)
-- Rode depois de 0001_turmas.sql.
--
-- Os arquivos ficam em pastas com o id da turma: <class_id>/<arquivo>.
-- Participantes baixam; só professores enviam e apagam. Limite de 20 MB.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'materiais',
  'materiais',
  false,
  20971520,
  array[
    'application/pdf',
    'image/png', 'image/jpeg', 'image/webp', 'image/gif',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword', 'application/vnd.ms-powerpoint', 'application/vnd.ms-excel',
    'text/plain', 'text/csv'
  ]
)
on conflict (id) do nothing;

create function public.storage_class_id(object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return split_part(object_name, '/', 1)::uuid;
exception when others then
  return null;
end;
$$;

grant execute on function public.storage_class_id(text) to authenticated;

create policy "participantes baixam materiais" on storage.objects
  for select to authenticated
  using (bucket_id = 'materiais' and public.is_member(public.storage_class_id(name)));

create policy "professores enviam materiais" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'materiais' and public.is_teacher(public.storage_class_id(name)));

create policy "professores apagam materiais" on storage.objects
  for delete to authenticated
  using (bucket_id = 'materiais' and public.is_teacher(public.storage_class_id(name)));
