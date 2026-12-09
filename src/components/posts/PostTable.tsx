"use client";
import Link from "next/link";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy, rectSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, ImageOff } from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { FORMATS, PLATFORMS } from "@/lib/constants";
import { useSignedUrls } from "@/lib/storage";
import { cn, fmtDate, stripHtml } from "@/lib/utils";
import type { Post } from "@/lib/types";

type P = Post & { clients?: { trade_name: string; accent_color: string | null } };

function Row({ p, href, selected, onSelect, sortable, showClient }: { p: P; href: string; selected: boolean; onSelect: (v: boolean) => void; sortable: boolean; showClient?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id, disabled: !sortable });
  return (
    <tr ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("group border-b border-line/70 bg-crema text-sm hover:bg-white/70", selected && "bg-lima/10", isDragging && "relative z-10 shadow-pop")}>
      <td className="w-8 pl-2">
        <input type="checkbox" checked={selected} onChange={(e) => onSelect(e.target.checked)} className="accent-navy" aria-label="Seleccionar" />
      </td>
      <td className="w-6">{sortable && <button {...listeners} {...attributes} className="cursor-grab text-carbon/20 hover:text-carbon/60" aria-label="Reordenar"><GripVertical className="h-4 w-4" /></button>}</td>
      <td className="w-10 py-2.5 text-xs text-carbon/40">{p.number ?? "—"}</td>
      <td className="py-2.5 pr-4">
        <Link href={href} className="block max-w-[340px]">
          <span className="block truncate font-medium text-carbon group-hover:text-rosa">{p.title}</span>
          <span className="block truncate text-xs text-carbon/45">{showClient && p.clients ? `${p.clients.trade_name} · ` : ""}{stripHtml(p.copy_out).slice(0, 80) || p.concept || "Sin copy"}</span>
        </Link>
      </td>
      <td className="whitespace-nowrap pr-4 text-xs text-carbon/60">{fmtDate(p.scheduled_date, "EEE d MMM")}{p.scheduled_time ? ` · ${p.scheduled_time.slice(0, 5)}` : ""}</td>
      <td className="pr-4 text-xs text-carbon/60">{PLATFORMS[p.platform] ?? p.platform}</td>
      <td className="pr-4 text-xs text-carbon/60">{FORMATS[p.format]}</td>
      <td className="pr-4 text-xs text-carbon/60">{p.pillar ?? "—"}</td>
      <td className="pr-3"><StatusBadge status={p.status} /></td>
    </tr>
  );
}

export function PostTable({ posts, hrefFor, selected, setSelected, onReorder, showClient }: {
  posts: P[]; hrefFor: (p: P) => string; selected: Set<string>; setSelected: (s: Set<string>) => void; onReorder?: (ids: string[]) => void; showClient?: boolean;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const all = posts.length > 0 && posts.every((p) => selected.has(p.id));
  function end(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id || !onReorder) return;
    const ids = posts.map((p) => p.id);
    onReorder(arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))));
  }
  return (
    <div className="overflow-x-auto rounded-[var(--radius-xl)] border border-line">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
        <table className="w-full min-w-[860px] text-left">
          <thead className="border-b border-line bg-crema-deep/50 text-[10px] uppercase tracking-wider text-carbon/45">
            <tr>
              <th className="pl-2"><input type="checkbox" checked={all} onChange={(e) => setSelected(e.target.checked ? new Set(posts.map((p) => p.id)) : new Set())} className="accent-navy" aria-label="Seleccionar todo" /></th>
              <th /><th className="py-2.5 font-medium">#</th><th className="font-medium">Publicación</th><th className="font-medium">Fecha</th>
              <th className="font-medium">Red</th><th className="font-medium">Formato</th><th className="font-medium">Pilar</th><th className="font-medium">Estado</th>
            </tr>
          </thead>
          <SortableContext items={posts.map((p) => p.id)} strategy={verticalListSortingStrategy}>
            <tbody>
              {posts.map((p) => (
                <Row key={p.id} p={p} href={hrefFor(p)} sortable={!!onReorder} showClient={showClient} selected={selected.has(p.id)}
                  onSelect={(v) => { const s = new Set(selected); if (v) s.add(p.id); else s.delete(p.id); setSelected(s); }} />
              ))}
            </tbody>
          </SortableContext>
        </table>
      </DndContext>
    </div>
  );
}

function Card({ p, href, url, sortable, selected, onSelect }: { p: P; href: string; url?: string; sortable: boolean; selected: boolean; onSelect: (v: boolean) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id, disabled: !sortable });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} {...attributes} {...listeners}
      className={cn("group relative overflow-hidden rounded-xl border border-line bg-white/70 transition hover:border-carbon/20", isDragging && "z-10 shadow-pop", selected && "ring-2 ring-lima")}>
      <input type="checkbox" checked={selected} onChange={(e) => onSelect(e.target.checked)} onPointerDown={(e) => e.stopPropagation()} className="absolute left-2 top-2 z-10 accent-navy opacity-0 group-hover:opacity-100 checked:opacity-100" />
      <Link href={href} className="block" draggable={false}>
        <div className="aspect-[4/5] bg-crema-deep" style={!url && p.placeholder_color ? { background: p.placeholder_color } : undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url ? <img src={url} alt="" className="h-full w-full object-cover" draggable={false} /> : <div className="flex h-full items-center justify-center text-carbon/25"><ImageOff className="h-6 w-6" strokeWidth={1.3} /></div>}
        </div>
        <div className="p-3">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-carbon/45">
            <span>#{p.number ?? "—"} · {FORMATS[p.format]}</span><span>{fmtDate(p.scheduled_date, "d MMM")}</span>
          </div>
          <p className="line-clamp-2 text-sm font-medium leading-snug text-carbon">{p.title}</p>
          <div className="mt-2"><StatusBadge status={p.status} /></div>
        </div>
      </Link>
    </div>
  );
}

export function PostCards({ posts, hrefFor, onReorder, selected, setSelected }: { posts: P[]; hrefFor: (p: P) => string; onReorder?: (ids: string[]) => void; selected: Set<string>; setSelected: (s: Set<string>) => void }) {
  const urls = useSignedUrls(posts.map((p) => p.cover_path));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  function end(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id || !onReorder) return;
    const ids = posts.map((p) => p.id);
    onReorder(arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))));
  }
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
      <SortableContext items={posts.map((p) => p.id)} strategy={rectSortingStrategy}>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {posts.map((p) => <Card key={p.id} p={p} href={hrefFor(p)} url={p.cover_path ? urls[p.cover_path] : undefined} sortable={!!onReorder}
            selected={selected.has(p.id)} onSelect={(v) => { const s = new Set(selected); if (v) s.add(p.id); else s.delete(p.id); setSelected(s); }} />)}
        </div>
      </SortableContext>
    </DndContext>
  );
}
