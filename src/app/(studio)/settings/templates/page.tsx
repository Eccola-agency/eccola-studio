"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Button, Empty, Field, Input, Modal, PageHeader, PageLoader, Select, Tabs, Textarea, useConfirm } from "@/components/ui";
import { FORMATS, TASK_PRIORITY } from "@/lib/constants";
import { fmtDate } from "@/lib/utils";
import type { PostFormat, Template } from "@/lib/types";

const KINDS: Record<string, string> = { month: "Parrillas", post: "Publicaciones", carousel: "Carruseles", reel: "Reels", task: "Tareas", campaign: "Campañas", presentation: "Presentaciones", approval: "Aprobación" };

export default function TemplatesPage() {
  const [kind, setKind] = useState("month");
  const [edit, setEdit] = useState<Partial<Template> | null>(null);
  const { confirm, node } = useConfirm();
  const { data, loading, reload } = useData(async () => must(await supabaseBrowser().from("templates").select("*").order("created_at", { ascending: false })) as Template[], []);
  const list = (data ?? []).filter((t) => t.kind === kind);

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Automatización" title="Plantillas" actions={kind !== "month" && <Button variant="primary" onClick={() => setEdit({ kind, name: "", data: defaultData(kind) })}><Plus className="h-3.5 w-3.5" />Plantilla</Button>}>
        Reutiliza estructuras. Las plantillas de parrilla se crean desde cualquier mes con “Guardar plantilla”.
      </PageHeader>
      <Tabs value={kind} onChange={setKind} className="mb-6" items={["month", "post", "carousel", "reel", "task"].map((k) => ({ value: k, label: KINDS[k] }))} />
      {loading ? <PageLoader /> : list.length === 0 ? <Empty title={`Sin plantillas de ${KINDS[kind]?.toLowerCase()}`}>{kind === "month" ? "Abre una parrilla y usa “Guardar plantilla”." : "Crea una para acelerar el trabajo repetitivo."}</Empty> : (
        <ul className="divide-y divide-line border-y border-line">
          {list.map((t) => (
            <li key={t.id} className="flex items-center gap-4 py-3">
              <button className="min-w-0 flex-1 text-left" onClick={() => kind !== "month" && setEdit(t)}><p className="font-medium">{t.name}</p><p className="text-xs text-carbon/45">{t.description ?? describe(t)} · {fmtDate(t.created_at)}</p></button>
              <Button size="icon" variant="ghost" onClick={async () => { if (await confirm(`¿Eliminar “${t.name}”?`)) { await supabaseBrowser().from("templates").delete().eq("id", t.id); reload(); } }}><Trash2 className="h-3.5 w-3.5" /></Button>
            </li>
          ))}
        </ul>
      )}
      <TemplateEditor t={edit} onClose={() => setEdit(null)} onSaved={reload} />
      {node}
    </div>
  );
}

function defaultData(kind: string): Record<string, unknown> {
  if (kind === "task") return { tasks: [{ title: "", offset_days: 0, priority: "medium" }] };
  if (kind === "carousel") return { format: "carousel", slides: 5, hook: "", cta: "" };
  if (kind === "reel") return { format: "reel", scenes: ["Hook", "Desarrollo", "Cierre / CTA"], cta: "" };
  return { format: "post", hook: "", cta: "", hashtags: "" };
}
function describe(t: Template) {
  const d = t.data as Record<string, unknown>;
  if (t.kind === "task") return `${(d.tasks as unknown[])?.length ?? 0} tareas`;
  if (t.kind === "carousel") return `${d.slides} diapositivas`;
  if (t.kind === "reel") return `${(d.scenes as unknown[])?.length ?? 0} escenas`;
  return FORMATS[(d.format as PostFormat) ?? "post"];
}

function TemplateEditor({ t, onClose, onSaved }: { t: Partial<Template> | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Partial<Template> | null>(null);
  if (t && f?.id !== t.id && (f === null || f.kind !== t.kind || t.id)) setF(t);
  if (!t || !f) { if (f) setF(null); return null; }
  const d = (f.data ?? {}) as Record<string, unknown>;
  const setD = (patch: Record<string, unknown>) => setF({ ...f, data: { ...d, ...patch } });
  const tasks = (d.tasks as { title: string; offset_days?: number; priority?: string }[]) ?? [];
  const scenes = (d.scenes as string[]) ?? [];
  return (
    <Modal open onClose={() => { setF(null); onClose(); }} title={f.id ? "Editar plantilla" : `Nueva plantilla · ${KINDS[f.kind!]}`} footer={<Button variant="primary" onClick={async () => {
      if (!f.name?.trim()) return toast.error("Ponle nombre");
      const payload = { kind: f.kind, name: f.name.trim(), description: f.description ?? null, data: f.data };
      const { error } = f.id ? await supabaseBrowser().from("templates").update(payload).eq("id", f.id) : await supabaseBrowser().from("templates").insert(payload);
      if (error) return toast.error(error.message);
      toast.success("Plantilla guardada"); setF(null); onClose(); onSaved();
    }}>Guardar</Button>}>
      <div className="space-y-4">
        <Field label="Nombre"><Input value={f.name ?? ""} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Descripción"><Input value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        {f.kind === "task" && (
          <div className="space-y-2">
            <span className="label">Tareas (días desde la fecha de inicio)</span>
            {tasks.map((x, i) => (
              <div key={i} className="flex gap-2">
                <Input value={x.title} placeholder="Tarea" onChange={(e) => setD({ tasks: tasks.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)) })} />
                <Input type="number" value={x.offset_days ?? 0} className="w-20" onChange={(e) => setD({ tasks: tasks.map((y, j) => (j === i ? { ...y, offset_days: Number(e.target.value) } : y)) })} />
                <Select value={x.priority ?? "medium"} className="w-28" onChange={(e) => setD({ tasks: tasks.map((y, j) => (j === i ? { ...y, priority: e.target.value } : y)) })}>{Object.entries(TASK_PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
                <button onClick={() => setD({ tasks: tasks.filter((_, j) => j !== i) })} className="text-carbon/30 hover:text-rosa"><X className="h-4 w-4" /></button>
              </div>
            ))}
            <Button size="sm" variant="ghost" onClick={() => setD({ tasks: [...tasks, { title: "", offset_days: 0, priority: "medium" }] })}><Plus className="h-3.5 w-3.5" />Tarea</Button>
          </div>
        )}
        {(f.kind === "post" || f.kind === "carousel" || f.kind === "reel") && (
          <>
            <Field label="Hook base"><Input value={(d.hook as string) ?? ""} onChange={(e) => setD({ hook: e.target.value })} /></Field>
            <Field label="CTA"><Input value={(d.cta as string) ?? ""} onChange={(e) => setD({ cta: e.target.value })} /></Field>
            {f.kind === "post" && <Field label="Hashtags"><Input value={(d.hashtags as string) ?? ""} onChange={(e) => setD({ hashtags: e.target.value })} /></Field>}
            {f.kind === "carousel" && <Field label="Número de diapositivas"><Input type="number" min={2} max={20} value={(d.slides as number) ?? 5} onChange={(e) => setD({ slides: Number(e.target.value) })} /></Field>}
            {f.kind === "reel" && (
              <div className="space-y-2">
                <span className="label">Escenas base</span>
                {scenes.map((x, i) => <div key={i} className="flex gap-2"><Input value={x} onChange={(e) => setD({ scenes: scenes.map((y, j) => (j === i ? e.target.value : y)) })} /><button onClick={() => setD({ scenes: scenes.filter((_, j) => j !== i) })} className="text-carbon/30 hover:text-rosa"><X className="h-4 w-4" /></button></div>)}
                <Button size="sm" variant="ghost" onClick={() => setD({ scenes: [...scenes, ""] })}><Plus className="h-3.5 w-3.5" />Escena</Button>
              </div>
            )}
            <Field label="Instrucciones de producción / diseño"><Textarea value={(d.design_notes as string) ?? ""} onChange={(e) => setD({ design_notes: e.target.value })} /></Field>
          </>
        )}
      </div>
    </Modal>
  );
}
