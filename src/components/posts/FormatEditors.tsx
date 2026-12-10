"use client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, ImagePlus, Plus, Trash2 } from "lucide-react";
import { Button, Input, Textarea } from "@/components/ui";
import { DropZone, ImageSlot } from "@/components/ui/upload";
import { isVideo, uploadFile, useSignedUrls } from "@/lib/storage";
import { errMsg, uid } from "@/lib/utils";
import type { Scene, Slide } from "@/lib/types";

function SortableItem({ id, children }: { id: string; children: (handle: React.ReactNode) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const handle = <button {...attributes} {...listeners} className="cursor-grab text-carbon/25 hover:text-carbon/60" aria-label="Reordenar"><GripVertical className="h-4 w-4" /></button>;
  return <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={isDragging ? "relative z-10 opacity-90" : ""}>{children(handle)}</div>;
}

function useSortList<T extends { id: string }>(items: T[], onChange: (v: T[]) => void) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = items.map((x) => x.id);
    onChange(arrayMove(items, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))));
  };
  return { sensors, onDragEnd };
}

export function SlidesEditor({ slides, onChange, prefix, disabled }: { slides: Slide[]; onChange: (s: Slide[]) => void; prefix: string; disabled?: boolean }) {
  const dnd = useSortList(slides, onChange);
  const up = (i: number, patch: Partial<Slide>) => onChange(slides.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <div>
      <DndContext sensors={dnd.sensors} collisionDetection={closestCenter} onDragEnd={dnd.onDragEnd}>
        <SortableContext items={slides.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-3">
            {slides.map((s, i) => (
              <SortableItem key={s.id} id={s.id}>
                {(handle) => (
                  <fieldset disabled={disabled} className="grid gap-3 rounded-xl border border-line bg-white/60 p-3 sm:grid-cols-[110px_1fr]">
                    <div className="flex gap-2">
                      <div className="flex flex-col items-center gap-2 pt-1">{handle}<span className="display text-lg text-navy">{i + 1}</span></div>
                      <ImageSlot prefix={prefix} path={s.image_path} onChange={(p) => up(i, { image_path: p })} aspect="aspect-[4/5]" label="Imagen" className="w-[78px] self-start" />
                    </div>
                    <div className="space-y-2">
                      <Textarea value={s.text} onChange={(e) => up(i, { text: e.target.value })} placeholder="Texto de la diapositiva" className="min-h-[56px]" />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input value={s.copy_in ?? ""} onChange={(e) => up(i, { copy_in: e.target.value })} placeholder="Copy in (texto en diseño)" />
                        <Input value={s.reference ?? ""} onChange={(e) => up(i, { reference: e.target.value })} placeholder="Referencia visual / URL" />
                      </div>
                      <div className="flex gap-2">
                        <Input value={s.notes ?? ""} onChange={(e) => up(i, { notes: e.target.value })} placeholder="Notas de diseño" />
                        <Button size="icon" variant="ghost" onClick={() => onChange(slides.filter((_, j) => j !== i))} aria-label="Eliminar slide"><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </div>
                  </fieldset>
                )}
              </SortableItem>
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {!disabled && <Button size="sm" variant="ghost" className="mt-3" onClick={() => onChange([...slides, { id: uid(), text: "" }])}><Plus className="h-3.5 w-3.5" />Añadir diapositiva</Button>}
    </div>
  );
}

export function ScenesEditor({ scenes, onChange, disabled }: { scenes: Scene[]; onChange: (s: Scene[]) => void; disabled?: boolean }) {
  const dnd = useSortList(scenes, onChange);
  const up = (i: number, patch: Partial<Scene>) => onChange(scenes.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <div>
      <DndContext sensors={dnd.sensors} collisionDetection={closestCenter} onDragEnd={dnd.onDragEnd}>
        <SortableContext items={scenes.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2.5">
            {scenes.map((s, i) => (
              <SortableItem key={s.id} id={s.id}>
                {(handle) => (
                  <fieldset disabled={disabled} className="flex gap-3 rounded-xl border border-line bg-white/60 p-3">
                    <div className="flex flex-col items-center gap-1 pt-1">{handle}<span className="text-xs font-semibold text-navy">E{i + 1}</span></div>
                    <div className="grid flex-1 gap-2 sm:grid-cols-2">
                      <Textarea value={s.description} onChange={(e) => up(i, { description: e.target.value })} placeholder="Escena / toma" className="min-h-[52px] sm:col-span-2" />
                      <Input value={s.on_screen_text ?? ""} onChange={(e) => up(i, { on_screen_text: e.target.value })} placeholder="Texto en pantalla" />
                      <Input value={s.voice ?? ""} onChange={(e) => up(i, { voice: e.target.value })} placeholder="Voz o diálogo" />
                      <Input value={s.shooting_notes ?? ""} onChange={(e) => up(i, { shooting_notes: e.target.value })} placeholder="Indicaciones de grabación" className="sm:col-span-2" />
                    </div>
                    <button onClick={() => onChange(scenes.filter((_, j) => j !== i))} className="self-start text-carbon/25 hover:text-rosa" aria-label="Eliminar escena"><Trash2 className="h-3.5 w-3.5" /></button>
                  </fieldset>
                )}
              </SortableItem>
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {!disabled && <Button size="sm" variant="ghost" className="mt-3" onClick={() => onChange([...scenes, { id: uid(), description: "" }])}><Plus className="h-3.5 w-3.5" />Añadir escena</Button>}
    </div>
  );
}

/** Galería del carrusel: sube varias imágenes de una vez, reordénalas arrastrando y quita las que sobren */
export function CarouselGallery({ slides, onChange, prefix, disabled }: { slides: Slide[]; onChange: (s: Slide[]) => void; prefix: string; disabled?: boolean }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const urls = useSignedUrls(slides.map((s) => s.image_path));
  const add = (r: { path: string; file: File }[]) => {
    // Rellena primero las diapositivas sin imagen, luego crea nuevas
    const next = [...slides];
    const queue = [...r].sort((a, b) => a.file.name.localeCompare(b.file.name, undefined, { numeric: true }));
    for (let i = 0; i < next.length && queue.length; i++) if (!next[i]!.image_path) next[i] = { ...next[i]!, image_path: queue.shift()!.path };
    queue.forEach((q) => next.push({ id: uid(), text: "", image_path: q.path }));
    onChange(next);
  };
  return (
    <div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e: DragEndEvent) => {
        if (!e.over || e.active.id === e.over.id) return;
        const ids = slides.map((s) => s.id);
        onChange(arrayMove(slides, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))));
      }}>
        <SortableContext items={slides.map((s) => s.id)} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
            {slides.map((s, i) => <GalleryTile key={s.id} id={s.id} n={i + 1} url={s.image_path ? urls[s.image_path] : undefined} text={s.text} disabled={disabled}
              onRemove={() => onChange(slides.filter((x) => x.id !== s.id))} />)}
            {!disabled && (
              <DropZone prefix={prefix} accept="image/*,video/*" multiple onUploaded={add} className="aspect-[4/5] px-2 py-0">
                <ImagePlus className="mb-1.5 h-5 w-5" strokeWidth={1.5} /><span>Subir imágenes</span><span className="text-[10px] text-carbon/35">varias a la vez</span>
              </DropZone>
            )}
          </div>
        </SortableContext>
      </DndContext>
      {slides.length > 0 && <p className="mt-2 text-[11px] text-carbon/40">{slides.length} diapositivas · arrastra para cambiar el orden. La primera es la portada en el grid.</p>}
    </div>
  );
}

function GalleryTile({ id, n, url, text, onRemove, disabled }: { id: string; n: number; url?: string; text: string; onRemove: () => void; disabled?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} {...attributes} {...listeners}
      className={`group relative aspect-[4/5] cursor-grab overflow-hidden rounded-lg border border-line bg-crema-deep active:cursor-grabbing ${isDragging ? "z-10 shadow-pop" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" draggable={false} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center p-2 text-center text-[11px] text-carbon/40">{text || "Sin imagen"}</div>}
      <span className="absolute left-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-navy px-1 text-[10px] font-semibold text-crema">{n}</span>
      {!disabled && (
        <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={onRemove} aria-label="Quitar diapositiva"
          className="absolute right-1.5 top-1.5 rounded-md bg-white/90 p-1 text-rosa opacity-0 transition group-hover:opacity-100"><Trash2 className="h-3.5 w-3.5" /></button>
      )}
    </div>
  );
}

/** Reel: video + portada (subida o tomada de un fotograma del video) */
export function ReelMedia({ prefix, videoPath, coverPath, onVideo, onCover, disabled }: {
  prefix: string; videoPath: string | null; coverPath: string | null; onVideo: (p: string | null) => void; onCover: (p: string | null) => void; disabled?: boolean;
}) {
  const videoUrl = useSignedUrls([videoPath])[videoPath ?? ""];
  const ref = useRef<HTMLVideoElement>(null);
  const [grabbing, setGrabbing] = useState(false);

  async function grabFrame() {
    const v = ref.current;
    if (!v || !v.videoWidth) return toast.error("Reproduce o adelanta el video hasta el fotograma que quieres");
    setGrabbing(true);
    try {
      const c = document.createElement("canvas");
      c.width = v.videoWidth; c.height = v.videoHeight;
      c.getContext("2d")!.drawImage(v, 0, 0);
      const blob: Blob = await new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("No se pudo capturar"))), "image/jpeg", 0.9));
      onCover(await uploadFile(prefix, new File([blob], `portada-${Math.round(v.currentTime * 10) / 10}s.jpg`, { type: "image/jpeg" })));
      toast.success("Portada tomada del video");
    } catch (e) { toast.error(errMsg(e)); } finally { setGrabbing(false); }
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div>
        <span className="label">Video del reel</span>
        {videoPath && videoUrl && isVideo(videoPath) ? (
          <div className="group relative aspect-[9/16] overflow-hidden rounded-xl border border-line bg-carbon">
            <video ref={ref} src={videoUrl} crossOrigin="anonymous" controls playsInline preload="metadata" className="h-full w-full object-contain" />
            {!disabled && <button type="button" onClick={() => onVideo(null)} className="absolute right-2 top-2 rounded-md bg-white/90 p-1 text-rosa opacity-0 transition group-hover:opacity-100" aria-label="Quitar video"><Trash2 className="h-3.5 w-3.5" /></button>}
          </div>
        ) : (
          <ImageSlot prefix={prefix} path={videoPath} onChange={onVideo} aspect="aspect-[9/16]" label="Subir video (MP4 / MOV)" accept="video/*" fit="contain" />
        )}
        {videoPath && videoUrl && !disabled && (
          <Button size="sm" variant="ghost" className="mt-2" loading={grabbing} onClick={grabFrame}><ImagePlus className="h-3.5 w-3.5" />Usar este fotograma como portada</Button>
        )}
      </div>
      <div>
        <span className="label">Portada del reel</span>
        <ImageSlot prefix={prefix} path={coverPath} onChange={onCover} aspect="aspect-[9/16]" label="Subir portada" accept="image/*" />
        <p className="mt-2 text-[11px] text-carbon/40">Es la imagen que se ve en el grid de Instagram y en las presentaciones.</p>
      </div>
    </div>
  );
}
