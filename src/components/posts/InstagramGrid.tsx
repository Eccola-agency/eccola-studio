"use client";
import { useState } from "react";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent, DragOverlay, type DragStartEvent } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Clapperboard, Copy as CarouselIcon, ImagePlus, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { useSignedUrls, uploadFile, isVideo } from "@/lib/storage";
import { StatusDot } from "@/components/ui";
import { cn, errMsg, fmtDate } from "@/lib/utils";
import type { Post } from "@/lib/types";

export type GridPost = Pick<Post, "id" | "title" | "format" | "status" | "cover_path" | "placeholder_color" | "scheduled_date" | "grid_position" | "client_id" | "slides">;

function coverOf(p: GridPost) {
  return p.cover_path ?? (p.format === "carousel" ? p.slides?.find((s) => s.image_path)?.image_path ?? null : null);
}

function Tile({ p, url, editable, clean, onOpen, onUpload }: { p: GridPost; url?: string; editable: boolean; clean?: boolean; onOpen?: (p: GridPost) => void; onUpload?: (p: GridPost, f: File) => Promise<void> }) {
  const locked = p.status === "published";
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id, disabled: !editable || locked });
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const cover = coverOf(p);
  const pendingDesign = !cover;
  return (
    <div
      ref={setNodeRef} {...attributes} {...listeners}
      style={{ transform: CSS.Transform.toString(transform), transition, background: !url ? p.placeholder_color ?? undefined : undefined }}
      onClick={() => onOpen?.(p)}
      onDragOver={(e) => { if (editable && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={async (e) => {
        if (!editable || !onUpload) return;
        e.preventDefault(); setOver(false);
        const f = e.dataTransfer.files[0];
        if (f) { setBusy(true); await onUpload(p, f); setBusy(false); }
      }}
      className={cn("group relative aspect-[4/5] cursor-pointer overflow-hidden bg-crema-deep", isDragging && "opacity-30", over && "ring-4 ring-inset ring-rosa", editable && !locked && "touch-none")}
    >
      {url ? (isVideo(cover) ? <video src={url} className="h-full w-full object-cover" muted /> : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={p.title} draggable={false} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
      )) : (
        <div className="flex h-full flex-col items-center justify-center gap-1 p-3 text-center">
          <span className="line-clamp-3 text-[11px] font-medium leading-tight text-carbon/55">{p.title}</span>
          {!clean && <span className="mt-1 flex items-center gap-1 text-[10px] text-rosa"><ImagePlus className="h-3 w-3" />Pendiente de diseño</span>}
        </div>
      )}
      {p.format === "reel" && <Clapperboard className="absolute right-2 top-2 h-4 w-4 text-white drop-shadow" />}
      {p.format === "carousel" && <CarouselIcon className="absolute right-2 top-2 h-4 w-4 text-white drop-shadow" />}
      {busy && <div className="absolute inset-0 flex items-center justify-center bg-white/60"><Loader2 className="h-5 w-5 animate-spin" /></div>}
      {!clean && (
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-carbon/70 to-transparent px-2 pb-1.5 pt-6 text-[10px] text-white opacity-0 transition group-hover:opacity-100">
          <StatusDot status={p.status} className="h-1.5 w-1.5" />
          <span className="truncate">{fmtDate(p.scheduled_date, "d MMM")}</span>
          {locked && <Lock className="ml-auto h-3 w-3" />}
        </div>
      )}
      {!clean && pendingDesign && url === undefined && <span className="absolute left-2 top-2 h-2 w-2 rounded-full bg-rosa" />}
    </div>
  );
}

export function InstagramGrid({ posts, editable, clean, onOpen, onReorder, onCoverUploaded }: {
  posts: GridPost[]; editable: boolean; clean?: boolean; onOpen?: (p: GridPost) => void;
  onReorder?: (ordered: GridPost[]) => void; onCoverUploaded?: (p: GridPost, path: string) => void;
}) {
  const urls = useSignedUrls(posts.map(coverOf));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [active, setActive] = useState<string | null>(null);

  function end(e: DragEndEvent) {
    setActive(null);
    if (!e.over || e.active.id === e.over.id || !onReorder) return;
    const ids = posts.map((p) => p.id);
    onReorder(arrayMove(posts, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))));
  }
  async function upload(p: GridPost, f: File) {
    try {
      if (!f.type.startsWith("image/") && !f.type.startsWith("video/")) throw new Error("Sube una imagen o video");
      const path = await uploadFile(`clients/${p.client_id}/posts/${p.id}`, f);
      onCoverUploaded?.(p, path);
    } catch (e) { toast.error(errMsg(e)); }
  }
  const activePost = posts.find((p) => p.id === active);

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={(e: DragStartEvent) => setActive(String(e.active.id))} onDragEnd={end} onDragCancel={() => setActive(null)}>
      <SortableContext items={posts.map((p) => p.id)} strategy={rectSortingStrategy}>
        <div className="grid grid-cols-3 gap-[3px]">
          {posts.map((p) => {
            const c = coverOf(p);
            return <Tile key={p.id} p={p} url={c ? urls[c] : undefined} editable={editable} clean={clean} onOpen={onOpen} onUpload={editable ? upload : undefined} />;
          })}
        </div>
      </SortableContext>
      <DragOverlay>
        {activePost && (() => { const c = coverOf(activePost); const u = c ? urls[c] : undefined; return (
          <div className="aspect-[4/5] overflow-hidden rounded-md bg-crema-deep shadow-pop" style={{ background: !u ? activePost.placeholder_color ?? undefined : undefined }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {u && !isVideo(c) && <img src={u} alt="" className="h-full w-full object-cover" />}
          </div>
        ); })()}
      </DragOverlay>
    </DndContext>
  );
}

/** Calcula nuevas posiciones y, opcionalmente, reasigna fechas para respetar el orden del feed (más reciente arriba) */
export function computeReorder(ordered: GridPost[], swapDates: boolean) {
  const n = ordered.length;
  const movable = (p: GridPost) => swapDates && !!p.scheduled_date && p.status !== "published";
  const pool = ordered.filter(movable).map((p) => p.scheduled_date!).sort().reverse();
  let k = 0;
  return ordered.map((p, i) => ({ id: p.id, grid_position: n - i, scheduled_date: movable(p) ? pool[k++]! : p.scheduled_date }));
}
