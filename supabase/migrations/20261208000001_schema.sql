-- =====================================================================
-- ECCOLA STUDIO · Esquema principal
-- Postgres 15+ / Supabase. Ejecutar en orden: 0001 schema, 0002 rls, 0003 storage
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tipos ----------
create type app_role as enum ('admin', 'collaborator', 'client');
create type client_status as enum ('active', 'paused', 'archived');
create type member_role as enum ('collaborator', 'client');
create type post_status as enum (
  'idea', 'in_progress', 'in_design', 'internal_review',
  'pending_client', 'changes_requested', 'approved',
  'scheduled', 'published', 'archived'
);
create type post_format as enum ('post', 'carousel', 'reel', 'story', 'video', 'other');
create type project_status as enum ('planning', 'active', 'on_hold', 'done', 'cancelled');
create type task_status as enum ('todo', 'in_progress', 'review', 'done');
create type task_priority as enum ('low', 'medium', 'high', 'urgent');
create type publish_mode as enum ('none', 'manual', 'api');
create type approval_decision as enum ('approved', 'changes_requested');
create type deliverable_mode as enum ('eccola', 'client', 'joint');

-- ---------- Usuarios ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  role app_role not null default 'client',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Identidad corporativa ECCOLA (fila única) ----------
create table public.agency_settings (
  id smallint primary key default 1 check (id = 1),
  trade_name text not null default 'ECCOLA',
  description text,
  services text,
  portfolio_url text,
  website text,
  instagram text,
  facebook text,
  tiktok text,
  linkedin text,
  whatsapp text,
  whatsapp_message text,
  email text,
  phone text,
  address text,
  hours text,
  contact_info text,
  business_links jsonb not null default '[]'::jsonb, -- [{label,url}]
  pdf_footer text,
  logo_path text,
  logo_variants jsonb not null default '[]'::jsonb, -- [{label,path}]
  updated_at timestamptz not null default now()
);
insert into public.agency_settings (id) values (1);

-- ---------- Clientes ----------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  trade_name text not null check (length(trim(trade_name)) > 0),
  legal_name text,
  industry text,
  description text,
  contact_name text,
  email text,
  phone text,
  whatsapp text,
  website text,
  address text,
  status client_status not null default 'active',
  start_date date,
  accent_color text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Información interna: nunca visible para usuarios cliente
create table public.client_internal (
  client_id uuid primary key references public.clients(id) on delete cascade,
  notes text,
  monthly_fee numeric(12,2),
  internal_costs text,
  updated_at timestamptz not null default now()
);

create table public.client_brand (
  client_id uuid primary key references public.clients(id) on delete cascade,
  logo_path text,
  logo_variants jsonb not null default '[]'::jsonb,
  colors jsonb not null default '[]'::jsonb,   -- [{name,hex}]
  fonts jsonb not null default '[]'::jsonb,    -- [{name,usage}]
  manual_path text,
  photo_style text,
  personality text,
  tone text,
  words_use text,
  words_avoid text,
  audience text,
  buyer_persona text,
  products text,
  differentiators text,
  business_goals text,
  social_goals text,
  visual_references text,
  updated_at timestamptz not null default now()
);

-- Asignación de colaboradores y usuarios cliente a cada marca
create table public.client_members (
  client_id uuid not null references public.clients(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role member_role not null,
  can_edit_content boolean not null default true,
  can_manage_files boolean not null default true,
  can_change_status boolean not null default true,
  can_manage_tasks boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (client_id, user_id)
);
create index on public.client_members (user_id);

create table public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  platform text not null, -- instagram, facebook, tiktok, linkedin, pinterest, otra
  username text,
  url text,
  account_type text,
  connection_status text not null default 'manual' check (connection_status in ('manual','connected','error','disconnected')),
  owner_id uuid references public.profiles(id) on delete set null,
  notes text,
  -- Preparado para OAuth oficial (Meta Graph, TikTok, LinkedIn). Nunca exponer al cliente.
  external_account_id text,
  created_at timestamptz not null default now()
);
create index on public.social_accounts (client_id);

-- ---------- Proyectos ----------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  kind text,
  description text,
  objectives text,
  owner_id uuid references public.profiles(id) on delete set null,
  start_date date,
  end_date date,
  status project_status not null default 'planning',
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index on public.projects (client_id);

-- ---------- Parrillas mensuales ----------
create table public.content_months (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  year int not null check (year between 2000 and 2100),
  month int not null check (month between 1 and 12),
  title text,
  objectives text,
  pillars jsonb not null default '[]'::jsonb, -- [{name,color,description}]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, year, month)
);

-- ---------- Publicaciones ----------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  month_id uuid references public.content_months(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  number int,
  grid_position double precision not null default 0, -- orden en el grid (mayor = más reciente/arriba)
  title text not null default 'Nueva publicación',
  scheduled_date date,
  scheduled_time time,
  platform text not null default 'instagram',
  format post_format not null default 'post',
  pillar text,
  objective text,
  concept text,
  hook text,
  copy_in text,
  copy_out text,       -- HTML enriquecido
  cta text,
  hashtags text,
  visual_references text,
  script text,         -- HTML enriquecido
  production_notes text,
  design_notes text,
  music_reference text,
  slides jsonb not null default '[]'::jsonb,  -- carrusel [{id,text,copy_in,reference,image_path,notes}]
  scenes jsonb not null default '[]'::jsonb,  -- reel [{id,description,on_screen_text,voice,shooting_notes}]
  cover_path text,     -- portada / imagen principal (Storage)
  final_path text,     -- archivo final (video, pdf…)
  placeholder_color text,
  owner_id uuid references public.profiles(id) on delete set null,
  status post_status not null default 'idea',
  content_hash text,
  current_version int not null default 0,
  approved_version int,
  approved_hash text,
  approved_at timestamptz,
  approved_by uuid references public.profiles(id) on delete set null,
  publish_mode publish_mode not null default 'none',
  published_at timestamptz,
  external_post_id text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.posts (client_id, scheduled_date);
create index on public.posts (month_id);
create index on public.posts (status);

create table public.post_versions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  version int not null,
  snapshot jsonb not null,
  content_hash text not null,
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (post_id, version)
);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  version int not null,
  content_hash text,
  decision approval_decision not null,
  comment text,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.approvals (post_id);

-- ---------- Tareas ----------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  post_id uuid references public.posts(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  description text,
  owner_id uuid references public.profiles(id) on delete set null,
  due_date date,
  priority task_priority not null default 'medium',
  status task_status not null default 'todo',
  position double precision not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.tasks (client_id);
create index on public.tasks (owner_id, due_date);

-- ---------- Comentarios (publicaciones, tareas, proyectos) ----------
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(trim(body)) > 0),
  is_internal boolean not null default false, -- nota privada ECCOLA
  post_version int,
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, task_id, project_id) = 1)
);
create index on public.comments (post_id);
create index on public.comments (task_id);

-- ---------- Biblioteca ----------
create table public.asset_folders (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete cascade, -- null = recursos de ECCOLA
  parent_id uuid references public.asset_folders(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete cascade, -- null = ECCOLA
  project_id uuid references public.projects(id) on delete set null,
  folder_id uuid references public.asset_folders(id) on delete set null,
  name text not null,
  category text not null default 'otro', -- logo, foto, video, reel, portada, diseno, plantilla, referencia, moodboard, marca, documento, otro
  tags text[] not null default '{}',
  description text,
  mime_type text,
  size_bytes bigint,
  width int,
  height int,
  storage_path text not null unique,
  client_visible boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.assets (client_id);
create index on public.assets using gin (tags);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);
create table public.collection_items (
  collection_id uuid not null references public.collections(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (collection_id, asset_id)
);

-- ---------- Plantillas ----------
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('month','post','carousel','reel','campaign','presentation','task','approval')),
  name text not null,
  description text,
  data jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- Entregables ----------
create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  month_id uuid references public.content_months(id) on delete cascade,
  title text not null,
  mode deliverable_mode not null default 'joint',
  sections jsonb not null default '{"cover":true,"objectives":true,"pillars":true,"calendar":true,"grid":true,"posts":true,"comments":false,"approval":true}'::jsonb,
  share_token text unique default encode(gen_random_bytes(18), 'hex'),
  is_shared boolean not null default false,
  client_visible boolean not null default true,
  expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- Notificaciones y actividad ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, read_at);

create table public.activity (
  id bigint generated always as identity primary key,
  client_id uuid references public.clients(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  entity text not null,
  entity_id uuid,
  action text not null,
  summary text,
  is_internal boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.activity (client_id, created_at desc);

-- =====================================================================
-- Funciones auxiliares de permisos (SECURITY DEFINER para evitar recursión RLS)
-- =====================================================================
create or replace function public.current_role_app() returns app_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid() and is_active), false)
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin','collaborator') from public.profiles where id = auth.uid() and is_active), false)
$$;

-- Staff con acceso a la marca (admin: todas; colaborador: asignadas)
create or replace function public.staff_has_client(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or (
    public.is_staff() and exists (
      select 1 from public.client_members m
      where m.client_id = cid and m.user_id = auth.uid() and m.member_role = 'collaborator'
    )
  )
$$;

-- Usuario cliente de esa marca
create or replace function public.is_client_of(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.client_members m
    join public.profiles p on p.id = m.user_id
    where m.client_id = cid and m.user_id = auth.uid() and m.member_role = 'client' and p.is_active
  )
$$;

create or replace function public.has_client_access(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.staff_has_client(cid) or public.is_client_of(cid)
$$;

-- Permiso granular para colaboradores
create or replace function public.staff_can(cid uuid, perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.client_members m
    join public.profiles p on p.id = m.user_id
    where m.client_id = cid and m.user_id = auth.uid() and m.member_role = 'collaborator'
      and p.role = 'collaborator' and p.is_active
      and case perm
        when 'content' then m.can_edit_content
        when 'files' then m.can_manage_files
        when 'status' then m.can_change_status
        when 'tasks' then m.can_manage_tasks
        else false end
  )
$$;

-- Estados que el cliente puede ver
create or replace function public.client_visible_status(s post_status) returns boolean
language sql immutable as $$
  select s in ('pending_client','changes_requested','approved','scheduled','published')
$$;

-- =====================================================================
-- Triggers
-- =====================================================================
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

create trigger t_clients_touch before update on public.clients for each row execute function public.touch_updated_at();
create trigger t_projects_touch before update on public.projects for each row execute function public.touch_updated_at();
create trigger t_months_touch before update on public.content_months for each row execute function public.touch_updated_at();
create trigger t_tasks_touch before update on public.tasks for each row execute function public.touch_updated_at();
create trigger t_brand_touch before update on public.client_brand for each row execute function public.touch_updated_at();

-- Alta de perfil al registrarse. El rol NUNCA se toma de los metadatos del usuario.
-- El primer usuario del sistema se convierte en administrador (arranque).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare first_user boolean;
begin
  select not exists (select 1 from public.profiles) into first_user;
  insert into public.profiles (id, email, full_name, role)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email,''), '@', 1)),
          case when first_user then 'admin'::app_role else 'client'::app_role end);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Solo un admin puede cambiar roles o desactivar usuarios
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active or new.email is distinct from old.email)
     and auth.uid() is not null and not public.is_admin() then
    raise exception 'Solo un administrador puede cambiar roles, correo o estado de usuarios';
  end if;
  return new;
end $$;
create trigger t_profiles_guard before update on public.profiles for each row execute function public.guard_profile_update();

-- Al crear un cliente: filas de marca e interna
create or replace function public.handle_new_client() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.client_brand (client_id) values (new.id) on conflict do nothing;
  insert into public.client_internal (client_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger t_clients_init after insert on public.clients for each row execute function public.handle_new_client();

-- Hash del contenido sustancial (lo que el cliente aprueba)
create or replace function public.post_content_hash(p public.posts) returns text
language sql immutable as $$
  select md5(concat_ws('§',
    p.format::text, p.concept, p.hook, p.copy_in, p.copy_out, p.cta, p.hashtags,
    p.script, p.cover_path, p.final_path, p.slides::text, p.scenes::text, p.platform))
$$;

create or replace function public.post_snapshot(p public.posts) returns jsonb
language sql immutable as $$
  select jsonb_build_object(
    'title', p.title, 'format', p.format, 'platform', p.platform, 'concept', p.concept,
    'hook', p.hook, 'copy_in', p.copy_in, 'copy_out', p.copy_out, 'cta', p.cta,
    'hashtags', p.hashtags, 'script', p.script, 'cover_path', p.cover_path,
    'final_path', p.final_path, 'slides', p.slides, 'scenes', p.scenes,
    'scheduled_date', p.scheduled_date, 'scheduled_time', p.scheduled_time)
$$;

-- Lógica central de versiones y aprobaciones
create or replace function public.posts_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.content_hash := public.post_content_hash(new);
  new.updated_at := now();

  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, auth.uid());
    return new;
  end if;

  -- Contenido modificado después de aprobado: vuelve a revisión interna
  if old.status in ('approved','scheduled') and new.status = old.status
     and old.approved_hash is not null and new.content_hash <> old.approved_hash then
    new.status := 'internal_review';
  end if;

  -- Si se edita contenido mientras el cliente lo revisa, se retira de aprobación
  if old.status = 'pending_client' and new.status = 'pending_client' and new.content_hash <> old.content_hash then
    new.status := 'internal_review';
  end if;

  -- Enviar a aprobación genera una versión inmutable
  if new.status = 'pending_client' and old.status <> 'pending_client' then
    new.current_version := old.current_version + 1;
  end if;

  -- Publicado: fecha de publicación
  if new.status = 'published' and old.status <> 'published' and new.published_at is null then
    new.published_at := now();
    if new.publish_mode = 'none' then new.publish_mode := 'manual'; end if;
  end if;

  -- No se puede marcar como aprobado manualmente sin registro de aprobación
  if new.status = 'approved' and old.status <> 'approved'
     and coalesce(current_setting('eccola.approval_rpc', true), '') <> 'on' then
    -- El staff puede registrar una aprobación recibida por otro canal: queda registrada
    if auth.uid() is not null then
      new.approved_at := now();
      new.approved_by := auth.uid();
      new.approved_version := new.current_version;
      new.approved_hash := new.content_hash;
    end if;
  end if;
  return new;
end $$;

create trigger t_posts_before before insert or update on public.posts
for each row execute function public.posts_before_write();

create or replace function public.posts_after_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if tg_op = 'INSERT' then
    insert into public.activity (client_id, actor_id, entity, entity_id, action, summary)
    values (new.client_id, auth.uid(), 'post', new.id, 'created', new.title);
    return new;
  end if;

  if new.current_version > old.current_version then
    insert into public.post_versions (post_id, client_id, version, snapshot, content_hash, created_by)
    values (new.id, new.client_id, new.current_version, public.post_snapshot(new), new.content_hash, auth.uid())
    on conflict (post_id, version) do nothing;
  end if;

  if new.status is distinct from old.status then
    insert into public.activity (client_id, actor_id, entity, entity_id, action, summary, is_internal)
    values (new.client_id, auth.uid(), 'post', new.id, 'status:' || new.status::text, new.title,
            not public.client_visible_status(new.status));

    if new.status = 'pending_client' then
      for r in select user_id from public.client_members where client_id = new.client_id and member_role = 'client' loop
        insert into public.notifications (user_id, type, title, body, link)
        values (r.user_id, 'approval_request', 'Contenido listo para tu revisión', new.title, '/portal/posts/' || new.id);
      end loop;
    end if;

    if old.status in ('approved','scheduled') and new.status = 'internal_review' then
      insert into public.activity (client_id, actor_id, entity, entity_id, action, summary)
      values (new.client_id, auth.uid(), 'post', new.id, 'modified_after_approval', 'Contenido modificado tras aprobación: requiere nueva aprobación');
    end if;
  end if;
  return new;
end $$;

create trigger t_posts_after after insert or update on public.posts
for each row execute function public.posts_after_write();

-- Aprobación / solicitud de cambios por parte del cliente (o registro por staff)
create or replace function public.review_post(p_post uuid, p_decision approval_decision, p_comment text default null)
returns public.posts
language plpgsql security definer set search_path = public as $$
declare p public.posts; r record;
begin
  select * into p from public.posts where id = p_post for update;
  if not found then raise exception 'Publicación no encontrada'; end if;
  if not (public.is_client_of(p.client_id) or public.staff_can(p.client_id, 'status')) then
    raise exception 'Sin permiso para revisar esta publicación';
  end if;
  if p.status not in ('pending_client','changes_requested') and public.is_client_of(p.client_id) then
    raise exception 'Esta publicación no está pendiente de aprobación';
  end if;
  if p_decision = 'changes_requested' and coalesce(trim(p_comment), '') = '' then
    raise exception 'Describe los cambios que necesitas';
  end if;

  insert into public.approvals (post_id, client_id, version, content_hash, decision, comment, user_id)
  values (p.id, p.client_id, p.current_version, p.content_hash, p_decision, nullif(trim(p_comment), ''), auth.uid());

  if nullif(trim(p_comment), '') is not null then
    insert into public.comments (client_id, post_id, user_id, body, post_version)
    values (p.client_id, p.id, auth.uid(), trim(p_comment), p.current_version);
  end if;

  perform set_config('eccola.approval_rpc', 'on', true);
  if p_decision = 'approved' then
    update public.posts set status = 'approved', approved_at = now(), approved_by = auth.uid(),
      approved_version = current_version, approved_hash = content_hash
    where id = p.id returning * into p;
  else
    update public.posts set status = 'changes_requested' where id = p.id returning * into p;
  end if;
  perform set_config('eccola.approval_rpc', 'off', true);

  for r in select m.user_id from public.client_members m where m.client_id = p.client_id and m.member_role = 'collaborator'
           union select id from public.profiles where role = 'admin' and is_active loop
    insert into public.notifications (user_id, type, title, body, link)
    values (r.user_id,
      case when p_decision = 'approved' then 'approved' else 'changes_requested' end,
      case when p_decision = 'approved' then 'Contenido aprobado' else 'Cambios solicitados' end,
      p.title || coalesce(' — ' || nullif(trim(p_comment), ''), ''),
      '/clients/' || p.client_id || '/posts/' || p.id);
  end loop;
  return p;
end $$;

-- Notificar comentarios del cliente al equipo
create or replace function public.comments_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; cid uuid; ttl text;
begin
  if new.post_id is null then return new; end if;
  select client_id, title into cid, ttl from public.posts where id = new.post_id;
  if public.is_client_of(cid) then
    for r in select m.user_id from public.client_members m where m.client_id = cid and m.member_role = 'collaborator'
             union select id from public.profiles where role = 'admin' and is_active loop
      insert into public.notifications (user_id, type, title, body, link)
      values (r.user_id, 'comment', 'Nuevo comentario del cliente', ttl || ': ' || left(new.body, 140), '/clients/' || cid || '/posts/' || new.post_id);
    end loop;
  elsif not new.is_internal then
    for r in select user_id from public.client_members where client_id = cid and member_role = 'client' loop
      insert into public.notifications (user_id, type, title, body, link)
      values (r.user_id, 'comment', 'ECCOLA respondió', ttl || ': ' || left(new.body, 140), '/portal/posts/' || new.post_id);
    end loop;
  end if;
  return new;
end $$;
create trigger t_comments_after after insert on public.comments for each row execute function public.comments_after_insert();

-- Forzar client_id coherente en comentarios
create or replace function public.comments_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := coalesce(auth.uid(), new.user_id);
  if new.post_id is not null then select client_id into new.client_id from public.posts where id = new.post_id;
  elsif new.task_id is not null then select client_id into new.client_id from public.tasks where id = new.task_id;
  elsif new.project_id is not null then select client_id into new.client_id from public.projects where id = new.project_id;
  end if;
  return new;
end $$;
create trigger t_comments_before before insert on public.comments for each row execute function public.comments_before_insert();

-- Notificar asignación de tareas
create or replace function public.tasks_after_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.owner_id is not null and (tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id)
     and new.owner_id is distinct from auth.uid() then
    insert into public.notifications (user_id, type, title, body, link)
    values (new.owner_id, 'task_assigned', 'Nueva tarea asignada', new.title, '/tasks');
  end if;
  return new;
end $$;
create trigger t_tasks_after after insert or update on public.tasks for each row execute function public.tasks_after_write();

-- =====================================================================
-- Duplicar una parrilla a otro mes (estructura, pilares, formatos; contenido editable)
-- =====================================================================
create or replace function public.duplicate_month(p_source uuid, p_year int, p_month int, p_copy_content boolean default false)
returns uuid
language plpgsql security definer set search_path = public as $$
declare src public.content_months; new_id uuid; delta int;
begin
  select * into src from public.content_months where id = p_source;
  if not found then raise exception 'Parrilla no encontrada'; end if;
  if not public.staff_can(src.client_id, 'content') then raise exception 'Sin permiso'; end if;

  insert into public.content_months (client_id, project_id, year, month, title, objectives, pillars)
  values (src.client_id, src.project_id, p_year, p_month, null, src.objectives, src.pillars)
  returning id into new_id;

  insert into public.posts (client_id, month_id, project_id, number, grid_position, title, scheduled_date, scheduled_time,
    platform, format, pillar, objective, concept, hook, copy_in, copy_out, cta, hashtags, script, slides, scenes, owner_id, status)
  select p.client_id, new_id, p.project_id, p.number, p.grid_position, p.title,
    case when p.scheduled_date is null then null else
      make_date(p_year, p_month, least(extract(day from p.scheduled_date)::int,
        extract(day from (make_date(p_year, p_month, 1) + interval '1 month - 1 day'))::int)) end,
    p.scheduled_time, p.platform, p.format, p.pillar, p.objective,
    case when p_copy_content then p.concept end, case when p_copy_content then p.hook end,
    case when p_copy_content then p.copy_in end, case when p_copy_content then p.copy_out end,
    p.cta, case when p_copy_content then p.hashtags end, case when p_copy_content then p.script end,
    case when p_copy_content then p.slides else coalesce((select jsonb_agg(jsonb_build_object('id', gen_random_uuid(), 'text', '', 'notes', '')) from jsonb_array_elements(p.slides)), '[]'::jsonb) end,
    case when p_copy_content then p.scenes else '[]'::jsonb end,
    p.owner_id, 'idea'
  from public.posts p where p.month_id = p_source and p.status <> 'archived';
  return new_id;
end $$;

-- Crear parrilla desde una plantilla de tipo 'month'
create or replace function public.month_from_template(p_template uuid, p_client uuid, p_year int, p_month int)
returns uuid
language plpgsql security definer set search_path = public as $$
declare t public.templates; new_id uuid; item jsonb; i int := 0;
begin
  select * into t from public.templates where id = p_template and kind = 'month';
  if not found then raise exception 'Plantilla no encontrada'; end if;
  if not public.staff_can(p_client, 'content') then raise exception 'Sin permiso'; end if;
  insert into public.content_months (client_id, year, month, objectives, pillars)
  values (p_client, p_year, p_month, t.data->>'objectives', coalesce(t.data->'pillars', '[]'::jsonb))
  returning id into new_id;
  for item in select * from jsonb_array_elements(coalesce(t.data->'posts', '[]'::jsonb)) loop
    i := i + 1;
    insert into public.posts (client_id, month_id, number, grid_position, title, format, pillar, platform, scheduled_date)
    values (p_client, new_id, i, i, coalesce(item->>'title', 'Publicación ' || i),
      coalesce((item->>'format')::post_format, 'post'), item->>'pillar', coalesce(item->>'platform', 'instagram'),
      case when item ? 'day' then make_date(p_year, p_month, least((item->>'day')::int,
        extract(day from (make_date(p_year, p_month, 1) + interval '1 month - 1 day'))::int)) end);
  end loop;
  return new_id;
end $$;

-- Recordatorios automáticos (programar con pg_cron: select cron.schedule('eccola-reminders','0 15 * * *','select public.run_reminders()'))
create or replace function public.run_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; r record;
begin
  -- Aprobaciones pendientes hace más de 2 días
  for r in select p.id, p.title, p.client_id, m.user_id from public.posts p
           join public.client_members m on m.client_id = p.client_id and m.member_role = 'client'
           where p.status = 'pending_client' and p.updated_at < now() - interval '2 days' loop
    insert into public.notifications (user_id, type, title, body, link)
    values (r.user_id, 'approval_reminder', 'Recordatorio: contenido pendiente de aprobación', r.title, '/portal/posts/' || r.id);
    n := n + 1;
  end loop;
  -- Tareas que vencen mañana
  for r in select id, title, owner_id from public.tasks
           where status <> 'done' and owner_id is not null and due_date = current_date + 1 loop
    insert into public.notifications (user_id, type, title, body, link)
    values (r.owner_id, 'task_due', 'Tarea vence mañana', r.title, '/tasks');
    n := n + 1;
  end loop;
  -- Publicaciones de los próximos 3 días sin aprobar
  for r in select p.id, p.title, p.client_id, p.owner_id from public.posts p
           where p.scheduled_date between current_date and current_date + 3
             and p.status not in ('approved','scheduled','published','archived') and p.owner_id is not null loop
    insert into public.notifications (user_id, type, title, body, link)
    values (r.owner_id, 'post_due', 'Publicación próxima sin aprobar', r.title, '/clients/' || r.client_id || '/posts/' || r.id);
    n := n + 1;
  end loop;
  return n;
end $$;
