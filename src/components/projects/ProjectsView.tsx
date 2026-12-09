"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { addMonths, differenceInCalendarDays, endOfMonth, format, max as maxDate, min as minDate, startOfMonth, subMonths } from "date-fns";
import { es } from "date-fns/locale";
import { ChevronLeft, ChevronRight, FolderKanban, Plus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Button, Empty, PageHeader, PageLoader, Tabs } from "@/components/ui";
import { QuickProjectModal } from "@/components/posts/QuickCreate";
import { PROJECT_STATUS } from "@/lib/constants";
import { cn, fmtDate } from "@/lib/utils";
import type { Project, ProjectStatus } from "@/lib/types";

type P = Project & { clients?: { trade_name: string; accent_color: string | null }; tasks?: { status: string }[] };
const COLS: ProjectStatus[] = ["planning", "active", "on_hold", "done"];

export function ProjectsView({ clientId }: { clientId?: string }) {
  const [view, setView] = useState<"list" | "kanban" | "calendar">("list");
  const [open, setOpen] = useState(false);
  const { data, setData, loading, reload } = useData(async () => {
    let q = supabaseBrowser().from("projects").select("*, clients(trade_name,accent_color), tasks(status)").order("start_date", { nullsFirst: false });
    if (clientId) q = q.eq("client_id", clientId);
    return must(await q) as P[];
  }, [clientId]);

  async function move(id: string, status: ProjectStatus) {
    if (!data) return;
    setData(data.map((p) => (p.id === id ? { ...p, status } : p)));
    const { error } = await supabaseBrowser().from("projects").update({ status }).eq("id", id);
    if (error) { toast.error(error.message); reload(); }
  }
  const progress = (p: P) => { const t = p.tasks ?? []; return t.length ? Math.round((t.filter((x) => x.status === "done").length / t.length) * 100) : null; };

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Campañas y proyectos" title="Proyectos" actions={<Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" />Proyecto</Button>}>
        Gestión mensual, campañas, lanzamientos, producciones e identidad.
      </PageHeader>
      <Tabs value={view} onChange={setView} className="mb-5" items={[{ value: "list", label: "Lista" }, { value: "kanban", label: "Kanban" }, { value: "calendar", label: "Calendario" }]} />
      {loading || !data ? <PageLoader /> : data.length === 0 ? (
        <Empty icon={<FolderKanban className="h-8 w-8" />} title="Sin proyectos" action={<Button variant="primary" onClick={() => setOpen(true)}>Crear proyecto</Button>} />
      ) : view === "list" ? (
        <ul className="divide-y divide-line border-y border-line">
          {data.map((p) => { const pr = progress(p); return (
            <li key={p.id}><Link href={`/projects/${p.id}`} className="flex flex-wrap items-center gap-4 py-3.5 hover:bg-white/50">
              <span className="h-8 w-1 rounded-full" style={{ background: p.clients?.accent_color ?? "#EB3772" }} />
              <span className="min-w-0 flex-1"><span className="block font-medium">{p.name}</span><span className="text-xs text-carbon/45">{p.clients?.trade_name} · {p.kind ?? "Proyecto"}</span></span>
              <span className="w-40 text-xs text-carbon/50">{fmtDate(p.start_date, "d MMM")} – {fmtDate(p.end_date, "d MMM yy")}</span>
              <span className="w-28">{pr !== null && <span className="block h-1.5 overflow-hidden rounded-full bg-carbon/10"><span className="block h-full bg-lima" style={{ width: `${pr}%` }} /></span>}</span>
              <span className="w-24 text-right text-xs text-carbon/60">{PROJECT_STATUS[p.status]}</span>
            </Link></li>
          ); })}
        </ul>
      ) : view === "kanban" ? (
        <Kanban projects={data} onMove={move} />
      ) : <Timeline projects={data} />}
      <QuickProjectModal open={open} onClose={() => setOpen(false)} clientId={clientId} onCreated={clientId ? reload : undefined} />
    </div>
  );
}

function Card({ p }: { p: P }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: p.id });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} style={transform ? { transform: `translate(${transform.x}px,${transform.y}px)`, zIndex: 50 } : undefined}
      className="cursor-grab rounded-lg border border-line bg-white p-3">
      <Link href={`/projects/${p.id}`} className="block font-medium hover:text-rosa" onPointerDown={(e) => e.stopPropagation()}>{p.name}</Link>
      <p className="text-[11px] text-carbon/45">{p.clients?.trade_name}</p>
      <p className="mt-2 text-[11px] text-carbon/45">{fmtDate(p.start_date, "d MMM")} – {fmtDate(p.end_date, "d MMM")}</p>
    </div>
  );
}
function Col({ s, children }: { s: ProjectStatus; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: s });
  return <div ref={setNodeRef} className={cn("min-h-[260px] rounded-xl bg-crema-deep/50 p-2.5", isOver && "bg-lima/20")}><p className="mb-2 px-1 text-xs font-medium text-carbon/60">{PROJECT_STATUS[s]}</p><div className="space-y-2">{children}</div></div>;
}
function Kanban({ projects, onMove }: { projects: P[]; onMove: (id: string, s: ProjectStatus) => void }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  return (
    <DndContext sensors={sensors} onDragEnd={(e: DragEndEvent) => e.over && onMove(String(e.active.id), e.over.id as ProjectStatus)}>
      <div className="grid gap-3 md:grid-cols-4">{COLS.map((c) => <Col key={c} s={c}>{projects.filter((p) => p.status === c).map((p) => <Card key={p.id} p={p} />)}</Col>)}</div>
    </DndContext>
  );
}

function Timeline({ projects }: { projects: P[] }) {
  const [anchor, setAnchor] = useState(() => startOfMonth(new Date()));
  const from = anchor, to = endOfMonth(addMonths(anchor, 2));
  const total = differenceInCalendarDays(to, from) + 1;
  const items = useMemo(() => projects.filter((p) => p.start_date || p.end_date).map((p) => {
    const s = new Date((p.start_date ?? p.end_date)! + "T12:00:00"), e = new Date((p.end_date ?? p.start_date)! + "T12:00:00");
    if (e < from || s > to) return null;
    const a = differenceInCalendarDays(maxDate([s, from]), from), b = differenceInCalendarDays(minDate([e, to]), from);
    return { p, left: (a / total) * 100, width: Math.max(((b - a + 1) / total) * 100, 1.5) };
  }).filter(Boolean) as { p: P; left: number; width: number }[], [projects, from, to, total]);
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <button onClick={() => setAnchor(subMonths(anchor, 1))} className="rounded p-1 hover:bg-carbon/5"><ChevronLeft className="h-4 w-4" /></button>
        <button onClick={() => setAnchor(addMonths(anchor, 1))} className="rounded p-1 hover:bg-carbon/5"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="relative overflow-hidden rounded-xl border border-line bg-white/50">
        <div className="grid grid-cols-3 border-b border-line text-xs text-carbon/50">{[0, 1, 2].map((i) => <div key={i} className="border-r border-line px-3 py-2 last:border-0">{format(addMonths(anchor, i), "MMMM yyyy", { locale: es })}</div>)}</div>
        <div className="space-y-1.5 p-3">
          {items.length === 0 && <p className="py-8 text-center text-sm text-carbon/45">Sin proyectos con fechas en este periodo.</p>}
          {items.map(({ p, left, width }) => (
            <div key={p.id} className="relative h-8">
              <Link href={`/projects/${p.id}`} className="absolute top-0 flex h-8 items-center truncate rounded-md px-2 text-xs font-medium text-white hover:brightness-110" style={{ left: `${left}%`, width: `${width}%`, background: p.clients?.accent_color ?? "#152C44" }}>{p.name}</Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
