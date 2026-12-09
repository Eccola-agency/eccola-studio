"use client";
import Link from "next/link";
import { useState } from "react";
import { addDays, format, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { ArrowUpRight, Plus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useData, useSession } from "@/lib/hooks";
import { Button, PageLoader, StatusDot, StatusBadge } from "@/components/ui";
import { QuickPostModal, QuickProjectModal } from "@/components/posts/QuickCreate";
import { NewClientModal } from "@/components/clients/NewClientModal";
import { FORMATS, TASK_PRIORITY } from "@/lib/constants";
import { cn, fmtDate } from "@/lib/utils";
import type { Activity, Post, PostStatus, Task } from "@/lib/types";
import { describe } from "@/lib/activity";

const PIPELINE: { key: PostStatus[]; label: string; hint: string }[] = [
  { key: ["idea", "in_progress"], label: "Planificadas", hint: "Idea o en desarrollo" },
  { key: ["in_design"], label: "En diseño", hint: "Pendientes de diseño" },
  { key: ["internal_review"], label: "Revisión interna", hint: "Antes de enviar" },
  { key: ["pending_client", "changes_requested"], label: "Con el cliente", hint: "Esperando respuesta o cambios" },
  { key: ["approved"], label: "Aprobadas", hint: "Listas para programar" },
  { key: ["scheduled"], label: "Programadas", hint: "En cola" },
  { key: ["published"], label: "Publicadas", hint: "Este mes" },
];

export default function Dashboard() {
  const { profile } = useSession();
  const [modal, setModal] = useState<null | "client" | "project" | "post">(null);
  const today = startOfDay(new Date());
  const from = format(today, "yyyy-MM-dd");
  const to = format(addDays(today, 13), "yyyy-MM-dd");
  const monthStart = format(new Date(today.getFullYear(), today.getMonth(), 1), "yyyy-MM-dd");

  const { data, loading } = useData(async () => {
    const sb = supabaseBrowser();
    const [clients, projects, posts, upcoming, tasks, activity] = await Promise.all([
      sb.from("clients").select("id", { count: "exact", head: true }).eq("status", "active"),
      sb.from("projects").select("id", { count: "exact", head: true }).in("status", ["planning", "active"]),
      sb.from("posts").select("id,status,scheduled_date,published_at").or(`scheduled_date.gte.${monthStart},scheduled_date.is.null`).neq("status", "archived"),
      sb.from("posts").select("id,title,status,format,scheduled_date,scheduled_time,client_id,clients(trade_name,accent_color)").gte("scheduled_date", from).lte("scheduled_date", to).neq("status", "archived").order("scheduled_date").order("scheduled_time", { nullsFirst: false }),
      sb.from("tasks").select("*, clients(trade_name)").neq("status", "done").order("due_date", { nullsFirst: false }).limit(8),
      sb.from("activity").select("*, profiles:actor_id(full_name,email)").order("created_at", { ascending: false }).limit(12),
    ]);
    return {
      clients: clients.count ?? 0, projects: projects.count ?? 0,
      posts: (posts.data ?? []) as Pick<Post, "id" | "status" | "scheduled_date">[],
      upcoming: (upcoming.data ?? []) as Post[], tasks: (tasks.data ?? []) as Task[],
      activity: (activity.data ?? []) as Activity[],
    };
  }, []);

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
  const first = (profile.full_name ?? profile.email).split(/[\s@]/)[0];
  const count = (k: PostStatus[]) => data?.posts.filter((p) => k.includes(p.status)).length ?? 0;
  const attention = data ? data.upcoming.filter((p) => ["idea", "in_progress", "in_design", "changes_requested"].includes(p.status)).slice(0, 6) : [];
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));

  return (
    <div className="animate-in">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow mb-3">{format(today, "EEEE d 'de' MMMM, yyyy", { locale: es })}</p>
          <h1 className="display text-[2.6rem] leading-none text-navy">{greet}, {first}<span className="text-rosa">.</span></h1>
          {data && <p className="mt-3 text-sm text-carbon/55">{data.clients} clientes activos · {data.projects} proyectos en curso · {count(["pending_client", "changes_requested"])} piezas esperando al cliente</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {profile.role === "admin" && <Button onClick={() => setModal("client")}><Plus className="h-3.5 w-3.5" />Cliente</Button>}
          <Button onClick={() => setModal("project")}><Plus className="h-3.5 w-3.5" />Proyecto</Button>
          <Button variant="primary" onClick={() => setModal("post")}><Plus className="h-3.5 w-3.5" />Publicación</Button>
        </div>
      </div>

      {loading || !data ? <PageLoader /> : (
        <>
          {/* Pipeline */}
          <section className="mb-12 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-xl)] border border-line bg-line sm:grid-cols-4 xl:grid-cols-7">
            {PIPELINE.map((s) => (
              <Link key={s.label} href={`/content?status=${s.key.join(",")}`} className="group bg-crema p-4 transition hover:bg-white">
                <p className="display text-3xl text-navy">{count(s.key)}</p>
                <p className="mt-1 text-[13px] font-medium text-carbon">{s.label}</p>
                <p className="text-[11px] text-carbon/40">{s.hint}</p>
              </Link>
            ))}
          </section>

          <div className="grid gap-10 xl:grid-cols-[1.6fr_1fr]">
            {/* Próximos 14 días */}
            <section>
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="display text-xl text-navy">Próximos 14 días</h2>
                <Link href="/calendar" className="text-xs text-carbon/50 hover:text-rosa">Calendario completo →</Link>
              </div>
              <div className="grid grid-cols-7 gap-px overflow-hidden rounded-[var(--radius-xl)] border border-line bg-line">
                {days.map((d) => {
                  const key = format(d, "yyyy-MM-dd");
                  const items = data.upcoming.filter((p) => p.scheduled_date === key);
                  const isToday = key === from;
                  return (
                    <div key={key} className={cn("min-h-[104px] bg-crema p-2", isToday && "bg-white")}>
                      <p className={cn("mb-1.5 text-[10px] uppercase tracking-wider", isToday ? "font-semibold text-rosa" : "text-carbon/40")}>
                        {format(d, "EEE d", { locale: es })}
                      </p>
                      <div className="space-y-1">
                        {items.slice(0, 3).map((p) => (
                          <Link key={p.id} href={`/clients/${p.client_id}/posts/${p.id}`} className="flex items-center gap-1.5 rounded px-1 py-0.5 text-[11px] hover:bg-carbon/5" title={`${p.clients?.trade_name} · ${p.title}`}>
                            <StatusDot status={p.status} className="h-1.5 w-1.5" />
                            <span className="truncate">{p.clients?.trade_name}</span>
                          </Link>
                        ))}
                        {items.length > 3 && <p className="px-1 text-[10px] text-carbon/40">+{items.length - 3} más</p>}
                      </div>
                    </div>
                  );
                })}
              </div>

              <h2 className="display mb-4 mt-10 text-xl text-navy">Necesita atención</h2>
              {attention.length === 0 ? (
                <p className="text-sm text-carbon/45">Nada urgente en las próximas dos semanas.</p>
              ) : (
                <ul className="divide-y divide-line border-y border-line">
                  {attention.map((p) => (
                    <li key={p.id}>
                      <Link href={`/clients/${p.client_id}/posts/${p.id}`} className="group flex items-center gap-4 py-3">
                        <span className="w-16 text-xs text-carbon/45">{fmtDate(p.scheduled_date, "d MMM")}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-carbon">{p.title}</span>
                          <span className="text-xs text-carbon/45">{p.clients?.trade_name} · {FORMATS[p.format]}</span>
                        </span>
                        <StatusBadge status={p.status} />
                        <ArrowUpRight className="h-4 w-4 text-carbon/20 transition group-hover:text-rosa" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <aside className="space-y-10">
              <section>
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="display text-xl text-navy">Tareas próximas</h2>
                  <Link href="/tasks" className="text-xs text-carbon/50 hover:text-rosa">Ver todas →</Link>
                </div>
                {data.tasks.length === 0 ? <p className="text-sm text-carbon/45">Sin tareas pendientes.</p> : (
                  <ul className="space-y-2">
                    {data.tasks.map((t) => {
                      const overdue = t.due_date && t.due_date < from;
                      return (
                        <li key={t.id} className="flex items-start gap-3 rounded-lg px-1 py-1.5">
                          <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", t.priority === "urgent" || t.priority === "high" ? "bg-rosa" : "bg-navy/30")} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-carbon">{t.title}</p>
                            <p className="text-[11px] text-carbon/45">
                              {t.clients?.trade_name ?? "Interno"} · <span className={overdue ? "text-rosa" : ""}>{t.due_date ? fmtDate(t.due_date, "d MMM") : "sin fecha"}</span>
                              {" · "}<span className={TASK_PRIORITY[t.priority].cls}>{TASK_PRIORITY[t.priority].label}</span>
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
              <section>
                <h2 className="display mb-4 text-xl text-navy">Actividad reciente</h2>
                {data.activity.length === 0 ? <p className="text-sm text-carbon/45">Aún no hay actividad.</p> : (
                  <ul className="space-y-3 border-l border-line pl-4">
                    {data.activity.map((a) => (
                      <li key={a.id} className="relative text-[13px]">
                        <span className="absolute -left-[19px] top-1.5 h-1.5 w-1.5 rounded-full bg-lima" />
                        <span className="text-carbon/80">{describe(a)}</span>
                        <span className="block text-[11px] text-carbon/35">{a.profiles?.full_name ?? "Sistema"} · {fmtDate(a.created_at, "d MMM, HH:mm")}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </aside>
          </div>
        </>
      )}

      <NewClientModal open={modal === "client"} onClose={() => setModal(null)} />
      <QuickProjectModal open={modal === "project"} onClose={() => setModal(null)} />
      <QuickPostModal open={modal === "post"} onClose={() => setModal(null)} />
    </div>
  );
}
