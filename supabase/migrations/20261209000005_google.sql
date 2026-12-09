-- =====================================================================
-- ECCOLA STUDIO · Conexión con Google Drive (para crear Google Sheets)
-- El token solo lo lee el servidor (service role). Sin políticas = nadie más lo ve.
-- =====================================================================
create table if not exists public.google_integration (
  id smallint primary key default 1 check (id = 1),
  refresh_token text,
  account_email text,
  folder_id text,
  connected_by uuid references public.profiles(id) on delete set null,
  connected_at timestamptz
);
alter table public.google_integration enable row level security;
revoke all on public.google_integration from anon, authenticated;
grant all on public.google_integration to service_role;
