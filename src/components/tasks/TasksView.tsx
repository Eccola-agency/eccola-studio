"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { CalendarDays, Columns3, List, ListChecks, Plus, Trash2, LayoutTemplate } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData, useSession } from "@/lib/hooks";
import { Avatar, Button, Empty, Field, Input, Modal, PageHeader, PageLoader, Select, Tabs, Textarea, useConfirm } from "@/components/ui";
import { Comments } from "@/components/posts/Comments";
import { PostCalendar } from "@/components/posts/PostCalendar";
import { TASK_PRIORITY, TASK_STATUS } from "@/lib/constants";
import { cn, fmtDate } from "@/lib/utils";
import type { Client, Post, Profile, Project, Task, TaskPriority, TaskStatus, Template } from "@/lib/types";

type T = Task & { clients?: { trade_name: string } | null; projects?: { name: string } | null; posts?: { title: string; client_id: string } | null };
const COLS: TaskStatus[] = ["todo", "in_progress", "review", "done"];

export function TasksView({ clientId, projectId, embedded }: { clientId?: string; projectId?: string; embedded?: boolean }) {
  const { profile } = useSession();
  const [view, setView] = useState<"pending" | "list" | "kanban" | "calendar">(embedded ? "kanban" : "pending");
  const [mine, setMine] = useState(false);
  const [edit, setEdit] = useState<Partial<T> | null>(null);
  const [fromTpl, setFromTpl] = useState(false);
  const sb = supabaseBrowser();

  const { data, setData, loading, reload } = useData(async () => {
    let q = sb.from("tasks").select("*, clients(trade_name), projects(name), posts(title,client_id)").order("position").order("due_date", { nullsFirst: false });
    if (clientId) q = q.eq("client_id", clientId);
    if (projectId) q = q.eq("project_id", projectId);
    const [tasks, team] = await Promise.all([q, sb.from("profiles").select("*").in("role", ["admin", "collaborator"]).eq("is_active", true)]);
    return { tasks: must(tasks) as T[], team: (team.data ?? []) as Profile[] };
  }, [clientId, projectId]);

  const tasks = useMemo(() => (data?.tasks ?? []).filter((t) => !mine || t.owner_id === profile.id), [data, mine, profile.id]);
  const today = new Date().toISOString().slice(0, 10);
  const team = data?.team ?? [];
  const who = (id: string | null) => team.find((t) => t.id === id);

  async function setStatus(id: string, status: TaskStatus) {
    if (!data) return;
    setData({ ...data, tasks: data.tasks.map((t) => (t.id === id ? { ...t, status } : t)) });
    const { error } = await sb.from("tasks").update({ status }).eq("id", id);
    if (error) { toast.error(error.message); reload(); }
  }
  async function moveDate(id: string, due_date: string) {
    if (!data) return;
    setData({ ...data, tasks: data.tasks.map((t) => (t.id === id ? { ...t, due_date } : t)) });
    const { error } = await sb.from("tasks").update({ due_date }).eq("id", id);
    if (error) { toast.error(error.message); reload(); }
  }

  const row = (t: T) => {
    const overdue = t.due_date && t.due_date < today && t.status !== "done";
    return (
      <li key={t.id} className="group flex items-center gap-3 py-2.5">
        <input type="checkbox" checked={t.status === "done"} onChange={(e) => setStatus(t.id, e.target.checked ? "done" : "todo")} className="h-4 w-4 accent-navy" aria-label="Completar" />
        <button onClick={() => setEdit(t)} className="min-w-0 flex-1 text-left">
          <span className={cn("block truncate text-sm", t.status === "done" && "text-carbon/40 line-through")}>{t.title}</span>
          <span className="text-[11px] text-carbon/45">
            {[t.clients?.trade_name ?? "Interno", t.projects?.name, t.posts?.title && `↳ ${t.posts.title}`].filter(Boolean).join(" · ")}
          </span>
        </button>
        <span className={cn("text-[11px]", TASK_PRIORITY[t.priority].cls)}>{TASK_PRIORITY[t.priority].label}</span>
        <span className={cn("w-16 text-right text-[11px]", overdue ? "font-medium text-rosa" : "text-carbon/45")}>{t.due_date ? fmtDate(t.due_date, "d MMM") : "—"}</span>
        <Avatar name={who(t.owner_id)?.full_name ?? who(t.owner_id)?.email ?? null} size={22} className={t.owner_id ? "" : "opacity-20"} />
      </li>
    );
  };

  const groups: [string, T[]][] = [
    ["Vencidas", tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < today)],
    ["Hoy", tasks.filter((t) => t.status !== "done" && t.due_date === today)],
    ["Próximas", tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date > today)],
    ["Sin fecha", tasks.filter((t) => t.status !== "done" && !t.due_date)],
  ];

  const body = loading || !data ? <PageLoader /> : tasks.length === 0 ? (
    <Empty icon={<ListChecks className="h-8 w-8" />} title="Sin tareas" action={<Button variant="primary" onClick={() => setEdit({ client_id: clientId ?? null, project_id: projectId ?? null })}>Crear tarea</Button>}>
      Organiza grabaciones, diseños, revisiones y entregas.
    </Empty>
  ) : view === "pending" ? (
    <div className="space-y-8">
      {groups.filter(([, l]) => l.length).map(([label, l]) => (
        <section key={label}><h3 className={cn("eyebrow mb-1", label === "Vencidas" && "text-rosa")}>{label} · {l.length}</h3><ul className="divide-y divide-line border-y border-line">{l.map(row)}</ul></section>
      ))}
      {groups.every(([, l]) => !l.length) && <p className="text-sm text-carbon/45">Todo completado. 🎉</p>}
    </div>
  ) : view === "list" ? (
    <ul className="divide-y divide-line border-y border-line">{tasks.map(row)}</ul>
  ) : view === "kanban" ? (
    <Kanban tasks={tasks} onMove={setStatus} onOpen={setEdit} who={who} />
  ) : (
    <PostCalendar month={new Date()} posts={tasks.filter((t) => t.due_date).map((t) => ({ id: t.id, title: t.title, scheduled_date: t.due_date, scheduled_time: null, status: t.status === "done" ? "published" : t.priority === "urgent" || t.priority === "high" ? "pending_client" : "in_progress", format: "other", client_id: t.client_id ?? "" } as unknown as Post))}
      hrefFor={() => "#"} onMove={moveDate} />
  );

  return (
    <div className={embedded ? "" : "animate-in"}>
      {!embedded && (
        <PageHeader eyebrow="Organización interna" title="Tareas" actions={<>
          <Button size="sm" variant="ghost" onClick={() => setFromTpl(true)}><LayoutTemplate className="h-3.5 w-3.5" />Desde plantilla</Button>
          <Button variant="primary" onClick={() => setEdit({ client_id: clientId ?? null, project_id: projectId ?? null })}><Plus className="h-3.5 w-3.5" />Tarea</Button>
        </>} />
      )}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs value={view} onChange={setView} items={[
          { value: "pending", label: <><ListChecks className="h-3.5 w-3.5" />Pendientes</> },
          { value: "list", label: <><List className="h-3.5 w-3.5" />Lista</> },
          { value: "kanban", label: <><Columns3 className="h-3.5 w-3.5" />Kanban</> },
          { value: "calendar", label: <><CalendarDays className="h-3.5 w-3.5" />Calendario</> },
        ]} />
        <label className="flex items-center gap-2 text-xs text-carbon/60"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="accent-navy" />Solo mis tareas</label>
        {embedded && <Button size="sm" variant="primary" className="ml-auto" onClick={() => setEdit({ client_id: clientId ?? null, project_id: projectId ?? null })}><Plus className="h-3.5 w-3.5" />Tarea</Button>}
      </div>
      {body}
      <TaskModal task={edit} onClose={() => setEdit(null)} team={team} fixedClient={clientId} fixedProject={projectId} onSaved={reload} currentUserId={profile.id} />
      <TaskTemplateModal open={fromTpl} onClose={() => setFromTpl(false)} clientId={clientId} projectId={projectId} onDone={reload} />
    </div>
  );
}

function Card({ t, onOpen, who }: { t: T; onOpen: (t: T) => void; who: (id: string | null) => Profile | undefined }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: t.id });
  const o = who(t.owner_id);
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} onClick={() => onOpen(t)}
      style={transform ? { transform: `translate(${transform.x}px,${transform.y}px)`, zIndex: 50 } : undefined}
      className={cn("cursor-grab rounded-lg border border-line bg-white p-3 text-sm shadow-[0_1px_0_rgb(0_0_0/.03)] active:cursor-grabbing", isDragging && "shadow-pop")}>
      <p className={cn("font-medium leading-snug", t.status === "done" && "text-carbon/40 line-through")}>{t.title}</p>
      <p className="mt-1 truncate text-[11px] text-carbon/45">{t.clients?.trade_name ?? "Interno"}{t.posts?.title ? ` · ${t.posts.title}` : ""}</p>
      <div className="mt-2.5 flex items-center justify-between text-[11px]">
        <span className={TASK_PRIORITY[t.priority].cls}>{TASK_PRIORITY[t.priority].label}</span>
        <span className="flex items-center gap-1.5 text-carbon/45">{t.due_date ? fmtDate(t.due_date, "d MMM") : ""}{o && <Avatar name={o.full_name ?? o.email} size={18} />}</span>
      </div>
    </div>
  );
}

function Column({ status, children, count }: { status: TaskStatus; children: React.ReactNode; count: number }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div ref={setNodeRef} className={cn("min-h-[300px] rounded-xl bg-crema-deep/50 p-2.5 transition", isOver && "bg-lima/20")}>
      <p className="mb-2.5 flex items-center justify-between px-1 text-xs font-medium text-carbon/60">{TASK_STATUS[status]}<span className="text-carbon/35">{count}</span></p>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Kanban({ tasks, onMove, onOpen, who }: { tasks: T[]; onMove: (id: string, s: TaskStatus) => void; onOpen: (t: T) => void; who: (id: string | null) => Profile | undefined }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  return (
    <DndContext sensors={sensors} onDragEnd={(e: DragEndEvent) => { if (e.over) { const t = tasks.find((x) => x.id === e.active.id); if (t && t.status !== e.over.id) onMove(t.id, e.over.id as TaskStatus); } }}>
      <div className="grid gap-3 overflow-x-auto md:grid-cols-4">
        {COLS.map((c) => { const l = tasks.filter((t) => t.status === c); return <Column key={c} status={c} count={l.length}>{l.map((t) => <Card key={t.id} t={t} onOpen={onOpen} who={who} />)}</Column>; })}
      </div>
    </DndContext>
  );
}

function TaskModal({ task, onClose, team, fixedClient, fixedProject, onSaved, currentUserId }: {
  task: Partial<T> | null; onClose: () => void; team: Profile[]; fixedClient?: string; fixedProject?: string; onSaved: () => void; currentUserId: string;
}) {
  const [f, setF] = useState<Partial<T>>({});
  const [clients, setClients] = useState<Pick<Client, "id" | "trade_name">[]>([]);
  const [projects, setProjects] = useState<Pick<Project, "id" | "name" | "client_id">[]>([]);
  const [saving, setSaving] = useState(false);
  const { confirm, node } = useConfirm();
  const sb = supabaseBrowser();
  const [lastId, setLastId] = useState<string | undefined>("__");
  if (task && (task.id ?? "new") !== lastId) {
    setLastId(task.id ?? "new");
    setF({ status: "todo", priority: "medium", ...task });
    sb.from("clients").select("id,trade_name").neq("status", "archived").order("trade_name").then(({ data }: { data: Pick<Client, "id" | "trade_name">[] | null }) => setClients(data ?? []));
    sb.from("projects").select("id,name,client_id").order("name").then(({ data }: { data: Pick<Project, "id" | "name" | "client_id">[] | null }) => setProjects(data ?? []));
  }
  if (!task) { if (lastId !== "__") setLastId("__"); return null; }

  async function save() {
    if (!f.title?.trim()) return toast.error("Escribe un título");
    setSaving(true);
    const payload = { title: f.title.trim(), description: f.description ?? null, client_id: f.client_id || null, project_id: f.project_id || null, owner_id: f.owner_id || null, due_date: f.due_date || null, priority: f.priority, status: f.status, post_id: f.post_id ?? null };
    const { error } = f.id ? await sb.from("tasks").update(payload).eq("id", f.id) : await sb.from("tasks").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(f.id ? "Tarea actualizada" : "Tarea creada"); onSaved(); onClose();
  }

  return (
    <Modal open onClose={onClose} title={f.id ? "Tarea" : "Nueva tarea"} size="lg" footer={<>
      {f.id && <Button variant="danger" className="mr-auto" onClick={async () => { if (!(await confirm("¿Eliminar tarea?"))) return; await sb.from("tasks").delete().eq("id", f.id!); onSaved(); onClose(); }}><Trash2 className="h-3.5 w-3.5" />Eliminar</Button>}
      <Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={saving} onClick={save}>Guardar</Button>
    </>}>
      <div className="grid gap-6 md:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          <Input value={f.title ?? ""} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Título" className="text-base font-medium" autoFocus />
          <Textarea value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Descripción" />
          {f.posts?.title && <Link href={`/clients/${f.posts.client_id}/posts/${f.post_id}`} className="link text-xs">Publicación relacionada: {f.posts.title}</Link>}
          {f.id && <div><p className="label">Comentarios</p><Comments target={{ task_id: f.id }} allowInternal={false} currentUserId={currentUserId} compact /></div>}
        </div>
        <div className="space-y-3">
          <Field label="Estado"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as TaskStatus })}>{COLS.map((c) => <option key={c} value={c}>{TASK_STATUS[c]}</option>)}</Select></Field>
          <Field label="Prioridad"><Select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as TaskPriority })}>{Object.entries(TASK_PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
          <Field label="Responsable"><Select value={f.owner_id ?? ""} onChange={(e) => setF({ ...f, owner_id: e.target.value || null })}><option value="">—</option>{team.map((t) => <option key={t.id} value={t.id}>{t.full_name ?? t.email}</option>)}</Select></Field>
          <Field label="Fecha límite"><Input type="date" value={f.due_date ?? ""} onChange={(e) => setF({ ...f, due_date: e.target.value || null })} /></Field>
          {!fixedClient && <Field label="Cliente"><Select value={f.client_id ?? ""} onChange={(e) => setF({ ...f, client_id: e.target.value || null, project_id: null })}><option value="">Interno ECCOLA</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.trade_name}</option>)}</Select></Field>}
          {!fixedProject && f.client_id && <Field label="Proyecto"><Select value={f.project_id ?? ""} onChange={(e) => setF({ ...f, project_id: e.target.value || null })}><option value="">—</option>{projects.filter((p) => p.client_id === f.client_id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>}
        </div>
      </div>
      {node}
    </Modal>
  );
}

function TaskTemplateModal({ open, onClose, clientId, projectId, onDone }: { open: boolean; onClose: () => void; clientId?: string; projectId?: string; onDone: () => void }) {
  const [list, setList] = useState<Template[] | null>(null);
  const [sel, setSel] = useState("");
  const [start, setStart] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  if (open && list === null) supabaseBrowser().from("templates").select("*").eq("kind", "task").then(({ data }: { data: Template[] | null }) => setList(data ?? []));
  return (
    <Modal open={open} onClose={onClose} size="sm" title="Tareas desde plantilla" footer={<Button variant="primary" disabled={!sel} loading={loading} onClick={async () => {
      const t = list?.find((x) => x.id === sel);
      const items = ((t?.data as { tasks?: { title: string; offset_days?: number; priority?: TaskPriority }[] })?.tasks ?? []);
      if (!items.length) return toast.error("La plantilla no tiene tareas");
      setLoading(true);
      const base = new Date(start + "T12:00:00");
      const { error } = await supabaseBrowser().from("tasks").insert(items.map((i, n) => ({
        title: i.title, priority: i.priority ?? "medium", client_id: clientId ?? null, project_id: projectId ?? null, position: n,
        due_date: i.offset_days != null ? new Date(base.getTime() + i.offset_days * 864e5).toISOString().slice(0, 10) : null,
      })));
      setLoading(false);
      if (error) return toast.error(error.message);
      toast.success(`${items.length} tareas creadas`); onClose(); onDone();
    }}>Crear tareas</Button>}>
      {list?.length === 0 ? <p className="text-sm text-carbon/55">Crea plantillas de tareas en Plantillas.</p> : (
        <div className="space-y-3">
          <Select value={sel} onChange={(e) => setSel(e.target.value)}><option value="">Elige una plantilla…</option>{list?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
          <Field label="Fecha de inicio (para calcular vencimientos)"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        </div>
      )}
    </Modal>
  );
}
