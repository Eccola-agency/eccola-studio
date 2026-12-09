"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { addDays, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { Plus } from "lucide-react";
import { StatusDot } from "@/components/ui";
import { FORMATS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Post } from "@/lib/types";

type CalPost = Post & { clients?: { trade_name: string; accent_color: string | null } };

function Chip({ p, href, draggable, showClient }: { p: CalPost; href: string; draggable: boolean; showClient?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: p.id, disabled: !draggable });
  return (
    <Link
      ref={setNodeRef} href={href} {...listeners} {...attributes}
      style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)`, zIndex: 50 } : undefined}
      className={cn("flex items-center gap-1.5 rounded-md border border-transparent bg-white/80 px-1.5 py-1 text-[11px] leading-tight shadow-[0_1px_0_rgb(0_0_0/.03)] hover:border-line",
        isDragging && "opacity-80 shadow-pop", draggable && "cursor-grab active:cursor-grabbing")}
      title={`${p.title} · ${FORMATS[p.format]}`}
    >
      {showClient && p.clients && <span className="h-3 w-[3px] shrink-0 rounded-full" style={{ background: p.clients.accent_color ?? "#EB3772" }} />}
      <StatusDot status={p.status} className="h-1.5 w-1.5" />
      <span className="truncate">{showClient && p.clients ? `${p.clients.trade_name} · ` : ""}{p.title}</span>
      {p.scheduled_time && <span className="ml-auto shrink-0 text-[10px] text-carbon/35">{p.scheduled_time.slice(0, 5)}</span>}
    </Link>
  );
}

function Day({ date, inMonth, children, onAdd }: { date: Date; inMonth: boolean; children: React.ReactNode; onAdd?: (d: string) => void }) {
  const key = format(date, "yyyy-MM-dd");
  const { setNodeRef, isOver } = useDroppable({ id: key });
  const today = key === format(new Date(), "yyyy-MM-dd");
  return (
    <div ref={setNodeRef} className={cn("group min-h-[118px] bg-crema p-1.5 transition", !inMonth && "bg-crema-deep/50", isOver && "bg-lima/20")}>
      <div className="mb-1 flex items-center justify-between px-1">
        <span className={cn("text-[11px]", today ? "flex h-5 w-5 items-center justify-center rounded-full bg-rosa font-semibold text-white" : inMonth ? "text-carbon/60" : "text-carbon/25")}>{format(date, "d")}</span>
        {onAdd && <button onClick={() => onAdd(key)} className="rounded p-0.5 text-carbon/30 opacity-0 hover:bg-carbon/5 hover:text-navy group-hover:opacity-100" aria-label="Añadir"><Plus className="h-3 w-3" /></button>}
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

export function PostCalendar({ month, posts, hrefFor, onMove, onAdd, showClient, view = "month" }: {
  month: Date; posts: CalPost[]; hrefFor: (p: CalPost) => string;
  onMove?: (id: string, date: string) => void; onAdd?: (date: string) => void; showClient?: boolean; view?: "month" | "week";
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [weekAnchor] = useState(() => (isSameMonth(new Date(), month) ? new Date() : startOfMonth(month)));
  const days = useMemo(() => {
    const start = view === "week" ? startOfWeek(weekAnchor, { weekStartsOn: 1 }) : startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = view === "week" ? endOfWeek(weekAnchor, { weekStartsOn: 1 }) : endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    const out: Date[] = [];
    for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
    return out;
  }, [month, view, weekAnchor]);
  const byDay = useMemo(() => {
    const m = new Map<string, CalPost[]>();
    posts.forEach((p) => { if (p.scheduled_date) m.set(p.scheduled_date, [...(m.get(p.scheduled_date) ?? []), p]); });
    m.forEach((l) => l.sort((a, b) => (a.scheduled_time ?? "99").localeCompare(b.scheduled_time ?? "99")));
    return m;
  }, [posts]);

  function end(e: DragEndEvent) {
    if (!e.over || !onMove) return;
    const p = posts.find((x) => x.id === e.active.id);
    if (p && p.scheduled_date !== e.over.id) onMove(String(e.active.id), String(e.over.id));
  }

  const unscheduled = posts.filter((p) => !p.scheduled_date);
  return (
    <DndContext sensors={sensors} onDragEnd={end}>
      <div className="overflow-x-auto">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-7 pb-2">
            {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => <div key={d} className="px-2 text-[10px] font-medium uppercase tracking-wider text-carbon/40">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-[var(--radius-xl)] border border-line bg-line">
            {days.map((d) => (
              <Day key={d.toISOString()} date={d} inMonth={view === "week" || isSameMonth(d, month)} onAdd={onAdd}>
                {(byDay.get(format(d, "yyyy-MM-dd")) ?? []).map((p) => <Chip key={p.id} p={p} href={hrefFor(p)} draggable={!!onMove} showClient={showClient} />)}
              </Day>
            ))}
          </div>
        </div>
      </div>
      {unscheduled.length > 0 && (
        <div className="mt-5">
          <p className="eyebrow mb-2">Sin fecha ({unscheduled.length}) · arrastra a un día</p>
          <div className="flex flex-wrap gap-1.5">{unscheduled.map((p) => <div key={p.id} className="w-56"><Chip p={p} href={hrefFor(p)} draggable={!!onMove} showClient={showClient} /></div>)}</div>
        </div>
      )}
    </DndContext>
  );
}

export function monthLabel(d: Date) {
  const s = format(d, "MMMM yyyy", { locale: es });
  return s[0]!.toUpperCase() + s.slice(1);
}
