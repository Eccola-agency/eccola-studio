# ECCOLA STUDIO

Plataforma privada de ECCOLA para gestionar clientes, planear contenido, producir piezas, recibir aprobaciones y generar entregables.

**Stack:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Auth, Postgres con RLS, Storage) · dnd-kit · TipTap · @react-pdf/renderer + sharp.

---

## 1. Qué incluye (v0.1)

| Módulo | Estado | Notas |
|---|---|---|
| Autenticación | ✅ | Email + contraseña, enlace mágico, recuperación, invitaciones. El primer usuario es administrador. |
| Roles y permisos | ✅ | Admin, colaborador (por marca, con permisos de contenido/estados/archivos/tareas) y cliente. **Aplicados con RLS en Postgres**, no solo en la UI. |
| Dashboard | ✅ | Pipeline por estado, próximos 14 días, lo que necesita atención, tareas, actividad, accesos rápidos. |
| Clientes y marcas | ✅ | Ficha comercial, notas internas (solo ECCOLA), brand book completo (logos, paleta, tipografías, manual, tono, buyer persona, moodboard…), historial. |
| Proyectos y campañas | ✅ | Lista, kanban, línea de tiempo, detalle con tareas, contenido, archivos y comentarios. |
| Parrilla mensual | ✅ | Tabla / calendario / tarjetas, filtros, búsqueda, selección múltiple, cambio de estado masivo, duplicar, eliminar, reordenar, objetivos y pilares, duplicar mes, crear desde plantilla, guardado automático. |
| Editor de publicaciones | ✅ | Texto enriquecido (negritas, listas, enlaces, emojis, copiar), editor de carrusel con slides reordenables, editor de reel (guion, escenas, música, portada, archivo final), vista previa, reutilizar archivos de la biblioteca. |
| Grid de Instagram | ✅ | 3 columnas, arrastrar y soltar, soltar imagen sobre una pieza para asignar diseño, colores temporales, historial de meses, sincronizado con la parrilla (opcionalmente reasigna fechas), vista cliente. |
| Calendario | ✅ | Mensual, semanal, lista y editorial; filtros por cliente, proyecto, red, formato, estado y responsable; arrastrar entre fechas. |
| Biblioteca | ✅ | Storage real, carpetas, colecciones, etiquetas, búsqueda, categorías, descarga del original, visibilidad para el cliente. |
| Aprobaciones y versiones | ✅ | 10 estados, versión inmutable al enviar, aprobación registrada con usuario/fecha/versión, cambios solicitados con comentario, **regreso automático a revisión si se modifica contenido aprobado**. |
| Portal del cliente | ✅ | Inicio con pendientes, calendario, feed, revisión y aprobación, comentarios, versiones, entregables y archivos. Optimizado para móvil. |
| Entregables | ✅ | PDF editorial (completo, solo calendario, solo grid, solo fichas, ficha individual), presentación web, enlace público con token, impresión. Tres modos de branding. |
| Identidad corporativa | ✅ | Todos los datos editables sin código; enlaces funcionales; alimenta portal y nuevos PDFs. |
| Redes sociales | ✅ (manual) | Registro de cuentas. Publicación directa por API **no implementada** (ver §7). |
| Tareas | ✅ | Pendientes, lista, kanban, calendario; ligadas a cliente/proyecto/publicación; plantillas de tareas. |
| Plantillas | ✅ | Parrillas, publicaciones, carruseles, reels y tareas. |
| Notificaciones | ✅ (in‑app) | Solicitud de aprobación, aprobado, cambios, comentarios, tareas asignadas, recordatorios programables. Correo: preparado, no activado. |

---

## 2. Estructura

```
supabase/
  migrations/          0001 esquema + triggers + RPC · 0002 RLS · 0003 Storage
  tests/               Pruebas de RLS contra Postgres local (run_local.sh)
src/
  app/(studio)/        Interfaz interna de ECCOLA
  app/portal/          Portal privado del cliente
  app/present/[id]     Presentación web autenticada
  app/share/[token]    Presentación pública por enlace
  app/api/pdf/...      Generación de PDF (servidor)
  app/actions/         Server actions (invitaciones)
  components/          UI, posts, grid, calendario, biblioteca, tareas, proyectos, portal, entregables
  lib/                 Supabase, tipos, storage, hooks, PDF, sanitización
```

---

## 3. Puesta en marcha local

Requisitos: Node 20+ y un proyecto de Supabase (gratuito sirve).

```bash
npm install
cp .env.example .env.local     # completa las variables (ver §4)
npm run dev                    # http://localhost:3000
```

1. Ejecuta las migraciones (ver §5).
2. Abre `/login` → “Crea la cuenta de administración”. El primer usuario queda como administrador.
3. Desde **Configuración → Identidad corporativa** carga logo, redes y contacto de ECCOLA.
4. En Supabase → Authentication → Providers → Email, **desactiva “Allow new users to sign up”** una vez creada tu cuenta: el resto entra por invitación.

## 4. Variables de entorno

| Variable | Obligatoria | Uso |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | URL del proyecto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sí | Clave pública (anon) |
| `SUPABASE_SERVICE_ROLE_KEY` | Sí para invitar y para enlaces públicos | Solo servidor. Nunca la expongas en el navegador |
| `NEXT_PUBLIC_SITE_URL` | Sí en producción | Para enlaces de invitación y redirecciones |
| `RESEND_API_KEY`, `NOTIFICATIONS_FROM` | No | Reservadas para correo transaccional (§7) |

## 5. Base de datos

En Supabase → SQL Editor ejecuta en orden:

1. `supabase/migrations/20261208000001_schema.sql`
2. `supabase/migrations/20261208000002_rls.sql`
3. `supabase/migrations/20261208000003_storage.sql` (crea el bucket privado `eccola` y sus políticas)
4. `supabase/migrations/20261208000004_grants.sql` (permisos de tablas; obligatorio en proyectos nuevos)
5. `supabase/migrations/20261209000005_google.sql` (conexión con Google Drive)

O con la CLI: `supabase link --project-ref <ref> && supabase db push`.

En Authentication → URL Configuration agrega `https://tu-dominio/auth/callback` a las Redirect URLs.

**Recordatorios automáticos (opcional):** activa la extensión `pg_cron` y ejecuta
`select cron.schedule('eccola-reminders', '0 15 * * *', 'select public.run_reminders()');`

### Modelo
Usuarios (`profiles`), clientes, marca (`client_brand`), info interna (`client_internal`), miembros por marca (`client_members`), redes, proyectos, parrillas (`content_months`), publicaciones, versiones, aprobaciones, tareas, comentarios, biblioteca (carpetas, archivos, colecciones), plantillas, entregables, notificaciones y actividad.

### Seguridad
- Cada tabla tiene RLS. Los clientes solo leen su marca y solo publicaciones en estados visibles (pendiente, cambios, aprobado, programado, publicado).
- Notas internas, costos, proyectos, tareas y comentarios privados nunca son visibles para clientes.
- Los clientes no pueden modificar publicaciones: aprueban o piden cambios mediante la función `review_post`, que registra versión, usuario y fecha.
- El rol nunca se toma de los metadatos de registro; solo un admin puede cambiarlo.
- Storage privado con URLs firmadas; las rutas `clients/{id}/…` aplican las mismas reglas.
- El HTML enriquecido se sanitiza antes de mostrarse.

## 6. Despliegue (Vercel recomendado)

1. Sube el repositorio a GitHub e impórtalo en Vercel.
2. Configura las variables de §4 (Production y Preview).
3. Deploy. Las rutas de PDF corren en Node (`runtime = "nodejs"`, `maxDuration = 60`).
4. Actualiza `NEXT_PUBLIC_SITE_URL` y las Redirect URLs de Supabase con el dominio final.
5. Configura SMTP propio en Supabase (Authentication → SMTP) para que las invitaciones salgan con el remitente de ECCOLA.

## 7. Integraciones externas

- **Google Sheets:** crea un OAuth Client tipo *Web application* en Google Cloud (API de Google Drive habilitada, alcance `drive.file`), con URI de redirección `https://TU-DOMINIO/api/google/callback`. Agrega `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en Vercel y conecta la cuenta en Configuración. Sin esto, la parrilla se descarga como .xlsx con el mismo diseño.

### Pendientes

- **Publicación directa en redes:** la tabla `social_accounts` ya tiene `external_account_id` y `posts` tiene `publish_mode` (`manual`/`api`) y `external_post_id`. Activarlo requiere una app aprobada de Meta (Instagram Graph API, permisos `instagram_content_publish`), TikTok Content Posting API y/o LinkedIn Marketing API, OAuth por cliente y un worker que publique a la hora programada. Mientras tanto la app **no simula publicaciones**: todo se marca como “Gestión manual”.
- **Correo de notificaciones:** hoy las notificaciones son in‑app (con tiempo real de Supabase y respaldo por sondeo). Para correo: crear una Edge Function o webhook de base de datos sobre `notifications` que envíe con Resend usando `RESEND_API_KEY`.
- **Realtime:** activo automáticamente si el proyecto tiene la publicación `supabase_realtime`.

## 8. Pruebas realizadas

- **RLS y lógica de negocio** (`npm run db:test`, requiere Postgres 15+ local): aislamiento entre clientes, notas privadas, permisos de colaborador, flujo de aprobación, versiones, regreso a revisión, duplicado de mes con ajuste de fechas, políticas de Storage y bloqueo de escalada de rol.
- **Build de producción y tipado estricto** sin errores.
- **End‑to‑end en navegador real (Chrome)** contra Supabase Auth y PostgREST oficiales: alta de admin, identidad corporativa, cliente y marca, parrilla con 4 piezas, editor de carrusel con imágenes, envío a aprobación, grid con reordenamiento, invitación de cliente, portal (sin acceso a piezas internas ni al estudio), solicitud de cambios → v2 → aprobación → regreso a revisión al editar, entregable web, 5 variantes de PDF, enlace público (sin piezas internas; token falso → 404), biblioteca con etiquetas y búsqueda, tareas en kanban, proyectos, duplicar mes, colaborador sin/con asignación, portal en móvil.

## 9. Limitaciones conocidas

- La vista semanal del calendario muestra la semana actual (o la primera del mes); navegar semana a semana se hace desde la vista mensual.
- Los PDFs usan Helvetica/Times (fuentes integradas) para garantizar que siempre rendericen; los videos se representan con marcador en el PDF.
- Eliminar un cliente borra sus datos pero no los archivos de Storage (bórralos desde la biblioteca antes, o archiva el cliente).
- Las plantillas de campañas, presentaciones y procesos de aprobación existen en el modelo de datos pero aún no tienen editor propio.
- La interfaz interna es responsive, pero está pensada para escritorio y tablet; en móvil se priorizó el portal del cliente.
- No se incluye logo oficial de ECCOLA: se usa una marca tipográfica hasta que se cargue en Identidad corporativa.
