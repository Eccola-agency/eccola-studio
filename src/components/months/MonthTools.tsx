"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useAutosave } from "@/lib/hooks";
import { Button, Field, Input, Modal, SaveIndicator, Select, Textarea, Toggle } from "@/components/ui";
import { MONTHS } from "@/lib/constants";
import { errMsg } from "@/lib/utils";
import type { ContentMonth, Pillar, Post, Template } from "@/lib/types";

const PILLAR_COLORS = ["#EB3772", "#C8D25E", "#152C44", "#252727", "#E9A4BC", "#8FA0B4"];

export function MonthSettings({ month, onChange }: { month: ContentMonth; onChange: (m: ContentMonth) => void }) {
  const [m, setM] = useState(month);
  useEffect(() => setM(month), [month.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const state = useAutosave(m, async (v) => {
    must(await supabaseBrowser().from("content_months").update({ title: v.title, objectives: v.objectives, pillars: v.pillars }).eq("id", v.id).select("id").single());
    onChange(v);
  });
  const setP = (pillars: Pillar[]) => setM({ ...m, pillars });
  return (
    <div className="grid gap-6 rounded-[var(--radius-xl)] border border-line bg-white/50 p-5 md:grid-cols-[1fr_1fr]">
      <div className="space-y-3">
        <div className="flex items-center justify-between"><p className="label mb-0">Objetivos del mes</p><SaveIndicator state={state} /></div>
        <Input value={m.title ?? ""} onChange={(e) => setM({ ...m, title: e.target.value })} placeholder="Concepto o nombre del mes (opcional)" />
        <Textarea value={m.objectives ?? ""} onChange={(e) => setM({ ...m, objectives: e.target.value })} placeholder="¿Qué queremos lograr este mes?" />
      </div>
      <div>
        <p className="label">Pilares de contenido</p>
        <div className="space-y-2">
          {m.pillars.map((p, i) => (
            <div key={i} className="flex items-center gap-2">
              <button type="button" className="h-6 w-6 shrink-0 rounded-full border border-line" style={{ background: p.color ?? PILLAR_COLORS[i % PILLAR_COLORS.length] }}
                onClick={() => setP(m.pillars.map((x, j) => j === i ? { ...x, color: PILLAR_COLORS[(PILLAR_COLORS.indexOf(x.color ?? "") + 1) % PILLAR_COLORS.length] } : x))} aria-label="Color" />
              <Input value={p.name} placeholder="Pilar" onChange={(e) => setP(m.pillars.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} className="h-8" />
              <Input value={p.description ?? ""} placeholder="Descripción" onChange={(e) => setP(m.pillars.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} className="h-8" />
              <button onClick={() => setP(m.pillars.filter((_, j) => j !== i))} className="text-carbon/30 hover:text-rosa"><X className="h-4 w-4" /></button>
            </div>
          ))}
          <Button size="sm" variant="ghost" onClick={() => setP([...m.pillars, { name: "", color: PILLAR_COLORS[m.pillars.length % PILLAR_COLORS.length] }])}><Plus className="h-3.5 w-3.5" />Pilar</Button>
        </div>
      </div>
    </div>
  );
}

export function DuplicateMonthModal({ open, onClose, month, onDone }: { open: boolean; onClose: () => void; month: ContentMonth; onDone: (y: number, m: number) => void }) {
  const next = month.month === 12 ? { y: month.year + 1, m: 1 } : { y: month.year, m: month.month + 1 };
  const [y, setY] = useState(next.y);
  const [mo, setMo] = useState(next.m);
  const [copy, setCopy] = useState(false);
  const [loading, setLoading] = useState(false);
  return (
    <Modal open={open} onClose={onClose} size="sm" title="Duplicar parrilla"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={loading} onClick={async () => {
        setLoading(true);
        const { error } = await supabaseBrowser().rpc("duplicate_month", { p_source: month.id, p_year: y, p_month: mo, p_copy_content: copy });
        setLoading(false);
        if (error) return toast.error(error.message.includes("duplicate key") ? "Ya existe una parrilla para ese mes" : error.message);
        toast.success(`Parrilla de ${MONTHS[mo - 1]} creada`);
        onClose(); onDone(y, mo);
      }}>Duplicar</Button></>}>
      <p className="mb-4 text-sm text-carbon/60">Se copian pilares, objetivos, formatos, número y estructura de cada publicación. Las fechas se ajustan al mes destino y todo queda en estado <b>Idea</b>.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Mes"><Select value={mo} onChange={(e) => setMo(Number(e.target.value))}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</Select></Field>
        <Field label="Año"><Input type="number" value={y} onChange={(e) => setY(Number(e.target.value))} /></Field>
      </div>
      <div className="mt-4"><Toggle checked={copy} onChange={setCopy} label="Copiar también textos (hooks, copies, guiones)" /></div>
    </Modal>
  );
}

export function TemplateFromMonth({ open, onClose, month, posts }: { open: boolean; onClose: () => void; month: ContentMonth; posts: Post[] }) {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <Modal open={open} onClose={onClose} size="sm" title="Guardar como plantilla"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={loading} onClick={async () => {
        if (!name.trim()) return toast.error("Ponle nombre a la plantilla");
        setLoading(true);
        try {
          must(await supabaseBrowser().from("templates").insert({
            kind: "month", name: name.trim(), description: `${posts.length} publicaciones`,
            data: { objectives: month.objectives, pillars: month.pillars, posts: posts.map((p) => ({ title: p.title, format: p.format, pillar: p.pillar, platform: p.platform, day: p.scheduled_date ? Number(p.scheduled_date.slice(8, 10)) : null })) },
          }).select("id").single());
          toast.success("Plantilla guardada"); onClose();
        } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
      }}>Guardar</Button></>}>
      <Field label="Nombre"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Mes estándar 12 piezas" autoFocus /></Field>
    </Modal>
  );
}

export function FromTemplateModal({ open, onClose, clientId, year, month, onDone }: { open: boolean; onClose: () => void; clientId: string; year: number; month: number; onDone: () => void }) {
  const [list, setList] = useState<Template[]>([]);
  const [sel, setSel] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!open) return;
    supabaseBrowser().from("templates").select("*").eq("kind", "month").order("created_at", { ascending: false })
      .then(({ data }: { data: Template[] | null }) => setList(data ?? []));
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} size="sm" title="Crear desde plantilla"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={loading} disabled={!sel} onClick={async () => {
        setLoading(true);
        const { error } = await supabaseBrowser().rpc("month_from_template", { p_template: sel, p_client: clientId, p_year: year, p_month: month });
        setLoading(false);
        if (error) return toast.error(error.message.includes("duplicate key") ? "Este mes ya tiene parrilla: usa una plantilla en un mes vacío" : error.message);
        toast.success("Parrilla creada"); onClose(); onDone();
      }}>Crear</Button></>}>
      {list.length === 0 ? <p className="text-sm text-carbon/55">Aún no hay plantillas de parrilla. Guarda una desde cualquier mes con “Guardar como plantilla”.</p> : (
        <div className="space-y-2">
          {list.map((t) => (
            <label key={t.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 ${sel === t.id ? "border-navy bg-white" : "border-line"}`}>
              <input type="radio" checked={sel === t.id} onChange={() => setSel(t.id)} className="accent-navy" />
              <span><span className="block text-sm font-medium">{t.name}</span><span className="text-xs text-carbon/45">{t.description}</span></span>
            </label>
          ))}
        </div>
      )}
    </Modal>
  );
}
