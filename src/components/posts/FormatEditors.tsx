"use client";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { Button, Input, Textarea } from "@/components/ui";
import { ImageSlot } from "@/components/ui/upload";
import { uid } from "@/lib/utils";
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
