"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Copy, ExternalLink, FileDown, FileStack, Link2, Plus, Printer, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Button, Empty, Field, Input, Modal, PageHeader, PageLoader, Select, Toggle, useConfirm } from "@/components/ui";
import { MONTHS } from "@/lib/constants";
import { fmtDate } from "@/lib/utils";
import type { Client, ContentMonth, Deliverable, DeliverableSections } from "@/lib/types";

type Row = Deliverable & { clients?: { trade_name: string }; content_months?: { year: number; month: number } | null };

const SECTION_LABELS: Record<keyof DeliverableSections, string> = {
  cover: "Portada y contacto", objectives: "Objetivos", pillars: "Pilares", calendar: "Calendario", grid: "Grid de Instagram",
  posts: "Fichas de publicación", comments: "Comentarios", approval: "Estado de aprobación",
};
const MODES = { joint: "ECCOLA + cliente", eccola: "Corporativo ECCOLA", client: "Branding del cliente" };

export function DeliverablesManager({ clientId }: { clientId?: string }) {
  const sp = useSearchParams();
  const preMonth = sp.get("month");
  const [creating, setCreating] = useState(!!preMonth);
  const { confirm, node } = useConfirm();
  const { data, loading, reload } = useData(async () => {
    let q = supabaseBrowser().from("deliverables").select("*, clients(trade_name), content_months(year,month)").order("created_at", { ascending: false });
    if (clientId) q = q.eq("client_id", clientId);
    return must(await q) as Row[];
  }, [clientId]);
  const site = typeof window !== "undefined" ? window.location.origin : "";

  async function toggleShare(d: Row) {
    const { error } = await supabaseBrowser().from("deliverables").update({ is_shared: !d.is_shared }).eq("id", d.id);
    if (error) return toast.error(error.message);
    if (!d.is_shared) { await navigator.clipboard.writeText(`${site}/share/${d.share_token}`).catch(() => {}); toast.success("Enlace público activado y copiado"); }
    else toast.success("Enlace público desactivado");
    reload();
  }

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Presentaciones y entregables" title="Entregables" actions={<Button variant="primary" onClick={() => setCreating(true)}><Plus className="h-3.5 w-3.5" />Nuevo entregable</Button>}>
        Convierte una parrilla en una presentación editorial: PDF, enlace web o impresión.
      </PageHeader>
      {loading || !data ? <PageLoader /> : data.length === 0 ? (
        <Empty icon={<FileStack className="h-8 w-8" />} title="Sin entregables todavía" action={<Button variant="primary" onClick={() => setCreating(true)}>Crear el primero</Button>}>
          Elige una parrilla mensual, el tipo de branding y las secciones a incluir.
        </Empty>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {data.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 py-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-carbon">{d.title}</p>
                <p className="text-xs text-carbon/45">
                  {!clientId && `${d.clients?.trade_name} · `}{d.content_months ? `${MONTHS[d.content_months.month - 1]} ${d.content_months.year} · ` : ""}{MODES[d.mode]} · {fmtDate(d.created_at)}
                  {d.is_shared && <span className="ml-1 text-rosa">· enlace público activo</span>}
                  {!d.client_visible && <span className="ml-1">· oculto en portal</span>}
                </p>
              </div>
              <a href={`/present/${d.id}`} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="h-3.5 w-3.5" />Presentación</Button></a>
              <PdfMenu id={d.id} />
              <Button size="sm" variant={d.is_shared ? "secondary" : "ghost"} onClick={() => toggleShare(d)}><Link2 className="h-3.5 w-3.5" />{d.is_shared ? "Desactivar enlace" : "Compartir enlace"}</Button>
              {d.is_shared && <Button size="icon" variant="ghost" title="Copiar enlace" onClick={async () => { await navigator.clipboard.writeText(`${site}/share/${d.share_token}`); toast.success("Enlace copiado"); }}><Copy className="h-3.5 w-3.5" /></Button>}
              <Button size="icon" variant="ghost" title="Eliminar" onClick={async () => {
                if (!(await confirm("¿Eliminar entregable?", "El enlace público dejará de funcionar."))) return;
                await supabaseBrowser().from("deliverables").delete().eq("id", d.id); reload();
              }}><Trash2 className="h-3.5 w-3.5" /></Button>
            </li>
          ))}
        </ul>
      )}
      <CreateModal open={creating} onClose={() => setCreating(false)} clientId={clientId} preMonth={preMonth} onDone={reload} />
      {node}
    </div>
  );
}

function PdfMenu({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const items: [string, string][] = [["full", "Parrilla completa"], ["calendar", "Solo calendario"], ["grid", "Solo grid"], ["copies", "Solo fichas y copies"]];
  return (
    <div className="relative">
      <Button size="sm" onClick={() => setOpen(!open)}><FileDown className="h-3.5 w-3.5" />PDF</Button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-1 w-52 overflow-hidden rounded-xl border border-line bg-crema py-1 shadow-pop">
            {items.map(([k, l]) => <a key={k} href={`/api/pdf/deliverable/${id}?only=${k}`} target="_blank" rel="noreferrer" onClick={() => setOpen(false)} className="block px-3 py-2 text-sm hover:bg-white">{l}</a>)}
            <a href={`/present/${id}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 border-t border-line px-3 py-2 text-sm hover:bg-white"><Printer className="h-3.5 w-3.5" />Imprimir versión web</a>
          </div>
        </>
      )}
    </div>
  );
}

function CreateModal({ open, onClose, clientId, preMonth, onDone }: { open: boolean; onClose: () => void; clientId?: string; preMonth: string | null; onDone: () => void }) {
  const [clients, setClients] = useState<Pick<Client, "id" | "trade_name">[]>([]);
  const [months, setMonths] = useState<ContentMonth[]>([]);
  const [f, setF] = useState({ client_id: clientId ?? "", month_id: preMonth ?? "", title: "", mode: "joint" as Deliverable["mode"], client_visible: true });
  const [sections, setSections] = useState<DeliverableSections>({ cover: true, objectives: true, pillars: true, calendar: true, grid: true, posts: true, comments: false, approval: true });
  const [loading, setLoading] = useState(false);
  const sb = supabaseBrowser();

  useEffect(() => { if (open && !clientId) sb.from("clients").select("id,trade_name").order("trade_name").then(({ data }: { data: Pick<Client, "id" | "trade_name">[] | null }) => setClients(data ?? [])); }, [open, clientId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!f.client_id) { setMonths([]); return; }
    sb.from("content_months").select("*").eq("client_id", f.client_id).order("year", { ascending: false }).order("month", { ascending: false })
      .then(({ data }: { data: ContentMonth[] | null }) => {
        const list = data ?? [];
        setMonths(list);
        const m = list.find((x) => x.id === (f.month_id || preMonth)) ?? list[0];
        if (m) setF((x) => ({ ...x, month_id: m.id, title: x.title || `Parrilla ${MONTHS[m.month - 1]} ${m.year}` }));
      });
  }, [f.client_id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal open={open} onClose={onClose} title="Nuevo entregable" footer={<>
      <Button variant="ghost" onClick={onClose}>Cancelar</Button>
      <Button variant="primary" loading={loading} onClick={async () => {
        if (!f.client_id || !f.month_id || !f.title.trim()) return toast.error("Completa cliente, parrilla y título");
        setLoading(true);
        const { data, error } = await sb.from("deliverables").insert({ ...f, title: f.title.trim(), sections }).select("id").single();
        setLoading(false);
        if (error) return toast.error(error.message);
        toast.success("Entregable creado"); onClose(); onDone();
        window.open(`/present/${(data as { id: string }).id}`, "_blank");
      }}>Crear y ver</Button>
    </>}>
      <div className="space-y-4">
        {!clientId && <Field label="Cliente"><Select value={f.client_id} onChange={(e) => setF({ ...f, client_id: e.target.value, month_id: "", title: "" })}><option value="">Selecciona…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.trade_name}</option>)}</Select></Field>}
        <Field label="Parrilla mensual">
          <Select value={f.month_id} onChange={(e) => setF({ ...f, month_id: e.target.value })} disabled={!months.length}>
            {!months.length && <option value="">Este cliente aún no tiene parrillas</option>}
            {months.map((m) => <option key={m.id} value={m.id}>{MONTHS[m.month - 1]} {m.year}</option>)}
          </Select>
        </Field>
        <Field label="Título"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Branding">
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(MODES) as Deliverable["mode"][]).map((m) => (
              <button key={m} type="button" onClick={() => setF({ ...f, mode: m })} className={`rounded-lg border px-3 py-2.5 text-left text-xs ${f.mode === m ? "border-navy bg-white text-navy" : "border-line text-carbon/60"}`}>{MODES[m]}</button>
            ))}
          </div>
        </Field>
        <div>
          <span className="label">Secciones</span>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(SECTION_LABELS) as (keyof DeliverableSections)[]).map((k) => (
              <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-navy" checked={sections[k]} onChange={(e) => setSections({ ...sections, [k]: e.target.checked })} />{SECTION_LABELS[k]}</label>
            ))}
          </div>
        </div>
        <Toggle checked={f.client_visible} onChange={(v) => setF({ ...f, client_visible: v })} label="Disponible en el portal del cliente" />
      </div>
    </Modal>
  );
}
