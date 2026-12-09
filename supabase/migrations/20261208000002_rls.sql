-- =====================================================================
-- ECCOLA STUDIO · Row Level Security
-- Regla: el aislamiento entre clientes se aplica en la base de datos, no en la UI.
-- =====================================================================

alter table public.profiles enable row level security;
alter table public.agency_settings enable row level security;
alter table public.clients enable row level security;
alter table public.client_internal enable row level security;
alter table public.client_brand enable row level security;
alter table public.client_members enable row level security;
alter table public.social_accounts enable row level security;
alter table public.projects enable row level security;
alter table public.content_months enable row level security;
alter table public.posts enable row level security;
alter table public.post_versions enable row level security;
alter table public.approvals enable row level security;
alter table public.tasks enable row level security;
alter table public.comments enable row level security;
alter table public.asset_folders enable row level security;
alter table public.assets enable row level security;
alter table public.collections enable row level security;
alter table public.collection_items enable row level security;
alter table public.templates enable row level security;
alter table public.deliverables enable row level security;
alter table public.notifications enable row level security;
alter table public.activity enable row level security;

-- ---------- profiles ----------
-- Staff ve a todo el equipo y a los usuarios de sus clientes; un cliente se ve a sí mismo y al equipo asignado a su marca
create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid()
  or public.is_staff()
  or exists (select 1 from public.client_members me join public.client_members other on other.client_id = me.client_id
             where me.user_id = auth.uid() and me.member_role = 'client' and other.user_id = profiles.id and other.member_role = 'collaborator')
);
create policy profiles_update_self on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- ---------- agency_settings ----------
-- Lectura: cualquier usuario autenticado (logo y contacto aparecen en portal y PDFs). Escritura: admin.
create policy agency_select on public.agency_settings for select to authenticated using (true);
create policy agency_update on public.agency_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- clients ----------
create policy clients_select on public.clients for select to authenticated using (public.has_client_access(id));
create policy clients_insert on public.clients for insert to authenticated with check (public.is_admin());
create policy clients_update on public.clients for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy clients_delete on public.clients for delete to authenticated using (public.is_admin());

-- ---------- client_internal (solo staff) ----------
create policy cinternal_select on public.client_internal for select to authenticated using (public.staff_has_client(client_id));
create policy cinternal_write on public.client_internal for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- client_brand ----------
create policy cbrand_select on public.client_brand for select to authenticated using (public.has_client_access(client_id));
create policy cbrand_update on public.client_brand for update to authenticated
  using (public.staff_can(client_id, 'content')) with check (public.staff_can(client_id, 'content'));

-- ---------- client_members ----------
create policy cmembers_select on public.client_members for select to authenticated using (
  user_id = auth.uid() or public.staff_has_client(client_id)
);
create policy cmembers_admin on public.client_members for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- social_accounts ----------
create policy social_select on public.social_accounts for select to authenticated using (public.has_client_access(client_id));
create policy social_write on public.social_accounts for all to authenticated
  using (public.staff_can(client_id, 'content')) with check (public.staff_can(client_id, 'content'));

-- ---------- projects (internos: el cliente no los ve directamente) ----------
create policy projects_select on public.projects for select to authenticated using (public.staff_has_client(client_id));
create policy projects_insert on public.projects for insert to authenticated with check (public.staff_can(client_id, 'tasks'));
create policy projects_update on public.projects for update to authenticated using (public.staff_can(client_id, 'tasks')) with check (public.staff_can(client_id, 'tasks'));
create policy projects_delete on public.projects for delete to authenticated using (public.is_admin());

-- ---------- content_months ----------
create policy months_select on public.content_months for select to authenticated using (public.has_client_access(client_id));
create policy months_write on public.content_months for insert to authenticated with check (public.staff_can(client_id, 'content'));
create policy months_update on public.content_months for update to authenticated using (public.staff_can(client_id, 'content')) with check (public.staff_can(client_id, 'content'));
create policy months_delete on public.content_months for delete to authenticated using (public.is_admin());

-- ---------- posts ----------
create policy posts_select on public.posts for select to authenticated using (
  public.staff_has_client(client_id)
  or (public.is_client_of(client_id) and public.client_visible_status(status))
);
create policy posts_insert on public.posts for insert to authenticated with check (public.staff_can(client_id, 'content'));
create policy posts_update on public.posts for update to authenticated
  using (public.staff_can(client_id, 'content') or public.staff_can(client_id, 'status'))
  with check (public.staff_can(client_id, 'content') or public.staff_can(client_id, 'status'));
create policy posts_delete on public.posts for delete to authenticated using (public.staff_can(client_id, 'content'));
-- Los clientes NO actualizan posts: usan public.review_post()

-- ---------- post_versions / approvals (solo lectura vía RLS; escritura por triggers/RPC) ----------
create policy versions_select on public.post_versions for select to authenticated using (public.has_client_access(client_id));
create policy approvals_select on public.approvals for select to authenticated using (public.has_client_access(client_id));

-- ---------- tasks (internas) ----------
create policy tasks_select on public.tasks for select to authenticated using (
  (client_id is null and public.is_staff()) or public.staff_has_client(client_id)
);
create policy tasks_insert on public.tasks for insert to authenticated with check (
  (client_id is null and public.is_staff()) or public.staff_can(client_id, 'tasks')
);
create policy tasks_update on public.tasks for update to authenticated using (
  (client_id is null and public.is_staff()) or public.staff_can(client_id, 'tasks') or owner_id = auth.uid()
) with check (
  (client_id is null and public.is_staff()) or public.staff_can(client_id, 'tasks') or (owner_id = auth.uid() and public.is_staff())
);
create policy tasks_delete on public.tasks for delete to authenticated using (
  (client_id is null and public.is_staff()) or public.staff_can(client_id, 'tasks')
);

-- ---------- comments ----------
create policy comments_select on public.comments for select to authenticated using (
  (client_id is null and public.is_staff())
  or public.staff_has_client(client_id)
  or (public.is_client_of(client_id) and not is_internal and post_id is not null
      and exists (select 1 from public.posts p where p.id = comments.post_id and public.client_visible_status(p.status)))
);
create policy comments_insert on public.comments for insert to authenticated with check (
  user_id = auth.uid() and (
    (client_id is null and public.is_staff())
    or public.staff_has_client(client_id)
    or (public.is_client_of(client_id) and not is_internal and post_id is not null)
  )
);
create policy comments_delete on public.comments for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- ---------- biblioteca ----------
create policy folders_select on public.asset_folders for select to authenticated using (
  (client_id is null and public.is_staff()) or public.staff_has_client(client_id)
);
create policy folders_write on public.asset_folders for all to authenticated using (
  (client_id is null and public.is_staff()) or public.staff_can(client_id, 'files')
) with check (
  (client_id is null and public.is_staff()) or public.staff_can(client_id, 'files')
);

create policy assets_select on public.assets for select to authenticated using (
  (client_id is null and public.is_staff())
  or public.staff_has_client(client_id)
  or (client_visible and public.is_client_of(client_id))
);
create policy assets_write on public.assets for all to authenticated using (
  (client_id is null and public.is_staff()) or public.staff_can(client_id, 'files')
) with check (
  (client_id is null and public.is_staff()) or public.staff_can(client_id, 'files')
);

create policy collections_all on public.collections for all to authenticated using (
  (client_id is null and public.is_staff()) or public.staff_has_client(client_id)
) with check (
  (client_id is null and public.is_staff()) or public.staff_can(client_id, 'files')
);
create policy collection_items_all on public.collection_items for all to authenticated using (
  exists (select 1 from public.collections c where c.id = collection_id and ((c.client_id is null and public.is_staff()) or public.staff_has_client(c.client_id)))
) with check (
  exists (select 1 from public.collections c where c.id = collection_id and ((c.client_id is null and public.is_staff()) or public.staff_can(c.client_id, 'files')))
);

-- ---------- plantillas (equipo) ----------
create policy templates_select on public.templates for select to authenticated using (public.is_staff());
create policy templates_write on public.templates for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------- entregables ----------
create policy deliverables_select on public.deliverables for select to authenticated using (
  public.staff_has_client(client_id) or (client_visible and public.is_client_of(client_id))
);
create policy deliverables_write on public.deliverables for all to authenticated using (public.staff_can(client_id, 'content')) with check (public.staff_can(client_id, 'content'));

-- ---------- notificaciones ----------
create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

-- ---------- actividad ----------
create policy activity_select on public.activity for select to authenticated using (
  (client_id is null and public.is_staff())
  or public.staff_has_client(client_id)
  or (not is_internal and public.is_client_of(client_id))
);

-- ---------- Permisos de ejecución de RPC ----------
revoke execute on function public.review_post(uuid, approval_decision, text) from public, anon;
grant execute on function public.review_post(uuid, approval_decision, text) to authenticated;
revoke execute on function public.duplicate_month(uuid, int, int, boolean) from public, anon;
grant execute on function public.duplicate_month(uuid, int, int, boolean) to authenticated;
revoke execute on function public.month_from_template(uuid, uuid, int, int) from public, anon;
grant execute on function public.month_from_template(uuid, uuid, int, int) to authenticated;
revoke execute on function public.run_reminders() from public, anon, authenticated;

-- Realtime opcional para notificaciones
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
