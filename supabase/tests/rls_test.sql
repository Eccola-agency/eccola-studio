-- Pruebas de aislamiento, roles, versiones y aprobaciones
\set ON_ERROR_STOP 1

-- Usuarios: el primero se vuelve admin automáticamente
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'admin@eccola.test'),
 ('00000000-0000-0000-0000-00000000000b', 'colab@eccola.test'),
 ('00000000-0000-0000-0000-0000000000c1', 'cliente1@marca.test'),
 ('00000000-0000-0000-0000-0000000000c2', 'cliente2@otra.test');

do $$ begin
  assert (select role from profiles where email='admin@eccola.test') = 'admin', 'primer usuario debe ser admin';
  assert (select role from profiles where email='colab@eccola.test') = 'client', 'resto entra como client sin acceso';
end $$;

update profiles set role='collaborator' where email='colab@eccola.test';

create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u::text, false); end $$;

-- ===== Admin crea dos clientes =====
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into clients (id, trade_name) values
 ('11111111-1111-1111-1111-111111111111', 'Marca Uno'),
 ('22222222-2222-2222-2222-222222222222', 'Marca Dos');
update client_internal set notes='Tarifa especial, NO mostrar' where client_id='11111111-1111-1111-1111-111111111111';
insert into client_members (client_id, user_id, member_role) values
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000b','collaborator'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-0000000000c1','client'),
 ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-0000000000c2','client');
insert into content_months (id, client_id, year, month, pillars) values
 ('33333333-3333-3333-3333-333333333333','11111111-1111-1111-1111-111111111111',2027,1,'[{"name":"Educativo"}]');
insert into posts (id, client_id, month_id, title, status, copy_out, scheduled_date, slides) values
 ('44444444-4444-4444-4444-444444444441','11111111-1111-1111-1111-111111111111','33333333-3333-3333-3333-333333333333','Idea interna','idea','borrador','2027-01-31','[{"id":"a","text":"x"}]'),
 ('44444444-4444-4444-4444-444444444442','11111111-1111-1111-1111-111111111111','33333333-3333-3333-3333-333333333333','Lista para cliente','in_design','copy v1','2027-01-10','[]');
insert into posts (client_id, title, status) values ('22222222-2222-2222-2222-222222222222','Post Marca Dos','pending_client');
insert into comments (post_id, body, is_internal) values ('44444444-4444-4444-4444-444444444442','Nota privada del equipo', true);

-- ===== Colaborador: solo marcas asignadas =====
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert (select count(*) from clients) = 1, 'colaborador solo ve Marca Uno';
  assert (select count(*) from posts) = 2, 'colaborador ve los posts de Marca Uno';
  assert (select count(*) from client_internal) = 1, 'colaborador ve info interna de su marca';
end $$;
do $$ begin
  begin insert into clients (trade_name) values ('Hack'); raise exception 'FALLO: colaborador creó cliente';
  exception when insufficient_privilege then null; end;
end $$;
-- Envía a aprobación → versión 1
update posts set status='pending_client' where id='44444444-4444-4444-4444-444444444442';
do $$ begin
  assert (select current_version from posts where id='44444444-4444-4444-4444-444444444442') = 1, 'versión 1 creada';
  assert (select count(*) from post_versions where post_id='44444444-4444-4444-4444-444444444442') = 1, 'snapshot guardado';
end $$;

-- ===== Cliente 1 =====
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
do $$ begin
  assert (select count(*) from clients) = 1, 'cliente1 solo ve su marca';
  assert (select count(*) from client_internal) = 0, 'cliente NO ve info interna';
  assert (select count(*) from posts) = 1, 'cliente solo ve posts en estados visibles';
  assert (select count(*) from comments) = 0, 'cliente NO ve notas privadas';
  assert (select count(*) from projects) = 0, 'cliente no ve proyectos internos';
  assert (select count(*) from notifications where type='approval_request') = 1, 'cliente notificado';
end $$;
-- Intento de modificar directamente: debe afectar 0 filas
update posts set status='approved' where id='44444444-4444-4444-4444-444444444442';
do $$ begin
  assert (select status from posts where id='44444444-4444-4444-4444-444444444442') = 'pending_client', 'cliente no puede saltarse el flujo';
end $$;
-- Solicitar cambios sin comentario falla
do $$ begin
  begin perform review_post('44444444-4444-4444-4444-444444444442','changes_requested',''); raise exception 'FALLO';
  exception when raise_exception then if sqlerrm = 'FALLO' then raise; end if; end;
end $$;
select status from review_post('44444444-4444-4444-4444-444444444442','changes_requested','Cambiar el CTA');
insert into comments (post_id, body) values ('44444444-4444-4444-4444-444444444442','¿Podemos usar otra foto?');
do $$ begin
  begin insert into comments (post_id, body, is_internal) values ('44444444-4444-4444-4444-444444444442','x', true);
    raise exception 'FALLO: cliente creó nota interna';
  exception when insufficient_privilege then null; end;
end $$;

-- ===== Cliente 2 no ve nada de Marca Uno =====
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
do $$ begin
  assert (select count(*) from clients) = 1 and (select trade_name from clients) = 'Marca Dos', 'aislamiento entre clientes';
  assert (select count(*) from posts where client_id='11111111-1111-1111-1111-111111111111') = 0, 'cliente2 no ve posts ajenos';
  assert (select count(*) from comments) = 0, 'cliente2 no ve comentarios ajenos';
end $$;
do $$ begin
  begin perform review_post('44444444-4444-4444-4444-444444444442','approved',null); raise exception 'FALLO';
  exception when raise_exception then if sqlerrm = 'FALLO' then raise; end if; end;
end $$;

-- ===== Ciclo: corregir, reenviar, aprobar, modificar → vuelve a revisión =====
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin assert (select count(*) from notifications where type='changes_requested') = 1, 'equipo notificado de cambios'; end $$;
update posts set copy_out='copy v2', status='pending_client' where id='44444444-4444-4444-4444-444444444442';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select status from review_post('44444444-4444-4444-4444-444444444442','approved',null);
do $$ begin
  assert (select approved_version from posts where id='44444444-4444-4444-4444-444444444442') = 2, 'aprobada versión 2';
  assert (select count(*) from approvals where post_id='44444444-4444-4444-4444-444444444442') = 2, 'historial de aprobaciones';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
update posts set scheduled_time='10:00' where id='44444444-4444-4444-4444-444444444442';
do $$ begin assert (select status from posts where id='44444444-4444-4444-4444-444444444442') = 'approved', 'cambio de hora no invalida aprobación'; end $$;
update posts set copy_out='copy v3 cambiado' where id='44444444-4444-4444-4444-444444444442';
do $$ begin assert (select status from posts where id='44444444-4444-4444-4444-444444444442') = 'internal_review', 'cambio sustancial regresa a revisión'; end $$;

-- ===== Duplicar mes (31 ene → 28 feb) =====
select duplicate_month('33333333-3333-3333-3333-333333333333', 2027, 2, false);
do $$ begin
  assert (select scheduled_date from posts p join content_months m on m.id=p.month_id where m.month=2 and p.title='Idea interna') = '2027-02-28', 'fechas ajustadas al mes';
  assert (select copy_out from posts p join content_months m on m.id=p.month_id where m.month=2 and p.title='Idea interna') is null, 'contenido limpio';
  assert (select jsonb_array_length(slides) from posts p join content_months m on m.id=p.month_id where m.month=2 and p.title='Idea interna') = 1, 'estructura de slides conservada';
end $$;

-- ===== Storage =====
reset role;
insert into storage.objects (bucket_id, name) values
 ('eccola','clients/11111111-1111-1111-1111-111111111111/posts/a.jpg'),
 ('eccola','clients/11111111-1111-1111-1111-111111111111/library/interno.pdf'),
 ('eccola','clients/22222222-2222-2222-2222-222222222222/posts/b.jpg'),
 ('eccola','agency/logo.png');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
do $$ begin
  assert (select count(*) from storage.objects) = 2, 'cliente1: su carpeta posts + logo agencia, no biblioteca interna ni otra marca';
end $$;
do $$ begin
  begin insert into storage.objects (bucket_id, name) values ('eccola','clients/11111111-1111-1111-1111-111111111111/posts/hack.jpg');
    raise exception 'FALLO: cliente subió archivo';
  exception when insufficient_privilege then null; end;
end $$;

-- ===== Escalada de rol bloqueada =====
do $$ begin
  begin update profiles set role='admin' where id='00000000-0000-0000-0000-0000000000c1'; raise exception 'FALLO';
  exception when raise_exception then if sqlerrm = 'FALLO' then raise; end if; end;
end $$;
reset role;
\echo 'Todas las aserciones pasaron'
