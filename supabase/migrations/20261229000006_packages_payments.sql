-- =====================================================================
-- ECCOLA STUDIO · Paquetes, cambios de paquete y pagos
-- =====================================================================

create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  summary text,                -- resumen corto: "8 posts · 1 reel · 3 historias"
  description text,            -- todo lo que incluye
  posts int not null default 0,
  reels int not null default 0,
  stories int not null default 0,
  carousels_max int not null default 0,
  price numeric(12,2),
  position int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.clients add column if not exists package_id uuid references public.packages(id) on delete set null;
alter table public.clients add column if not exists package_price numeric(12,2);         -- precio acordado (null = precio de lista)
alter table public.clients add column if not exists payment_frequency text not null default 'monthly' check (payment_frequency in ('monthly','biweekly'));
alter table public.clients add column if not exists package_since date;
alter table public.clients add column if not exists greeting_name text;                  -- "Mia" para el saludo del portal

create table if not exists public.package_changes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  from_package uuid references public.packages(id) on delete set null,
  to_package uuid references public.packages(id) on delete set null,
  price numeric(12,2),
  effective_date date not null default current_date,
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists package_changes_client on public.package_changes (client_id, created_at desc);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  concept text not null default 'package' check (concept in ('package','ads','other')),
  description text,
  period_start date,
  due_date date,
  amount numeric(12,2) not null check (amount >= 0),
  status text not null default 'pending' check (status in ('paid','pending','overdue','cancelled')),
  paid_at date,
  method text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists payments_client on public.payments (client_id, due_date desc);

alter table public.agency_settings add column if not exists change_deadline_day int not null default 25 check (change_deadline_day between 1 and 31);
alter table public.agency_settings add column if not exists portal_package_message text default '¡Hagámoslo distinto!';

-- Historial automático al cambiar de paquete
create or replace function public.clients_package_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.package_id is distinct from old.package_id or new.package_price is distinct from old.package_price then
    insert into public.package_changes (client_id, from_package, to_package, price, effective_date, created_by)
    values (new.id, old.package_id, new.package_id, coalesce(new.package_price, (select price from public.packages where id = new.package_id)),
            coalesce(new.package_since, current_date), auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists t_clients_package on public.clients;
create trigger t_clients_package after update on public.clients for each row execute function public.clients_package_history();

-- RLS
alter table public.packages enable row level security;
alter table public.package_changes enable row level security;
alter table public.payments enable row level security;

drop policy if exists packages_select on public.packages;
create policy packages_select on public.packages for select to authenticated using (
  public.is_staff() or exists (select 1 from public.clients c where c.package_id = packages.id and public.is_client_of(c.id))
);
drop policy if exists packages_write on public.packages;
create policy packages_write on public.packages for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists package_changes_select on public.package_changes;
create policy package_changes_select on public.package_changes for select to authenticated using (public.staff_has_client(client_id));
drop policy if exists package_changes_write on public.package_changes;
create policy package_changes_write on public.package_changes for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists payments_select on public.payments;
create policy payments_select on public.payments for select to authenticated using (
  public.staff_has_client(client_id) or (public.is_client_of(client_id) and status <> 'cancelled')
);
drop policy if exists payments_write on public.payments;
create policy payments_write on public.payments for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.packages, public.package_changes, public.payments to authenticated, service_role;

-- Paquetes de ECCOLA (solo si aún no hay ninguno)
insert into public.packages (name, summary, description, posts, reels, stories, carousels_max, price, position)
select * from (values
  ('Starter', '8 posts · 1 reel · 3 historias',
   E'8 posts para feed (máx. 1 carrusel)\n1 Reel editado\n3 historias diseñadas\nCopywriting para publicaciones\nCalendario mensual de contenido\nProgramación de publicaciones\nDiseño gráfico adaptado a la identidad de marca\n1 ronda de modificaciones', 8, 1, 3, 1, 3500.00, 1),
  ('Impulse', '10 posts · 3 reels · 6 historias',
   E'10 posts (máx. 2 carruseles)\n3 Reels editados\n6 historias diseñadas\nCopywriting con CTAs\nCalendario mensual estratégico\nProgramación de contenido\nInvestigación de tendencias\nReporte básico de resultados\nDiseño gráfico adaptado a la identidad de marca\n1 ronda de modificaciones', 10, 3, 6, 2, 5500.00, 2),
  ('Growth', '12 posts · 4 reels · 10 historias',
   E'12 posts (máx. 4 carruseles)\n4 Reels (concepto, guion y edición)\n10 historias diseñadas\nEstrategia mensual de contenido\nCopywriting estratégico\nCalendario editorial\nProgramación de contenido\nAnálisis de tendencias y competencia\nReporte mensual de estadísticas\nDiseño gráfico adaptado a la identidad de marca\nMáximo 2 rondas de modificaciones', 12, 4, 10, 4, 8500.00, 3),
  ('Full Brand', '16 posts · 6 reels · 15 historias',
   E'16 posts (máx. 6 carruseles)\n6 Reels (concepto, guion y edición)\n15 historias diseñadas\nEstrategia integral mensual\nPlaneación de campañas y lanzamientos\nCopywriting especializado\nCalendario editorial\nProgramación de contenido\nAnálisis de competencia\nReporte mensual de resultados\nGestión básica de comunidad\nReunión mensual de estrategia\nDiseño gráfico adaptado a la identidad de marca\nMáximo 2 rondas de modificaciones', 16, 6, 15, 6, 12500.00, 4)
) as v(name, summary, description, posts, reels, stories, carousels_max, price, position)
where not exists (select 1 from public.packages);
