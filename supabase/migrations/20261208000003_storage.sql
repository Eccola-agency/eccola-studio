-- =====================================================================
-- ECCOLA STUDIO · Storage (bucket privado "eccola")
-- Convención de rutas:
--   agency/...                    → logos y recursos de ECCOLA (lectura: autenticados; escritura: admin)
--   clients/{client_id}/brand/... → identidad del cliente (cliente puede leer)
--   clients/{client_id}/posts/... → diseños, portadas y finales (cliente puede leer)
--   clients/{client_id}/library/... → biblioteca (cliente solo si el asset es client_visible)
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit)
values ('eccola', 'eccola', false, 524288000)
on conflict (id) do nothing;

create or replace function public.storage_client_id(path text) returns uuid
language plpgsql immutable as $$
begin
  if split_part(path, '/', 1) <> 'clients' then return null; end if;
  return split_part(path, '/', 2)::uuid;
exception when others then return null;
end $$;

create policy eccola_read on storage.objects for select to authenticated using (
  bucket_id = 'eccola' and (
    (split_part(name, '/', 1) = 'agency')
    or public.staff_has_client(public.storage_client_id(name))
    or (public.is_client_of(public.storage_client_id(name)) and (
          split_part(name, '/', 3) in ('brand', 'posts')
          or exists (select 1 from public.assets a where a.storage_path = name and a.client_visible)
       ))
  )
);

create policy eccola_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'eccola' and (
    (split_part(name, '/', 1) = 'agency' and public.is_admin())
    or public.staff_can(public.storage_client_id(name), 'files')
    or public.staff_can(public.storage_client_id(name), 'content')
  )
);

create policy eccola_update on storage.objects for update to authenticated using (
  bucket_id = 'eccola' and (
    (split_part(name, '/', 1) = 'agency' and public.is_admin())
    or public.staff_can(public.storage_client_id(name), 'files')
  )
);

create policy eccola_delete on storage.objects for delete to authenticated using (
  bucket_id = 'eccola' and (
    (split_part(name, '/', 1) = 'agency' and public.is_admin())
    or public.staff_can(public.storage_client_id(name), 'files')
  )
);
