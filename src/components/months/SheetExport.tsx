"use client";
import { useEffect, useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button, Field, Input, Modal, Select, Tabs } from "@/components/ui";
import { MONTHS } from "@/lib/constants";
import type { Client, ContentMonth } from "@/lib/types";

/** Genera la parrilla con el diseño de Google Sheets de ECCOLA */
export function SheetExportModal({ open, onClose, clientId, monthId }: { open: boolean; onClose: () => void; clientId?: string; monthId?: string }) {
  const [mode, setMode] = useState<"month" | "blank">(monthId ? "month" : "month");
  const [clients, setClients] = useState<Pick<Client, "id" | "trade_name">[]>([]);
  const [months, setMonths] = useState<ContentMonth[]>([]);
  const now = new Date();
  const [f, setF] = useState({ client: clientId ?? "", month: monthId ?? "", year: now.getFullYear(), m: now.getMonth() + 1, rows: 12 });
  const sb = supabaseBrowser();

  useEffect(() => {
    if (!open || clientId) return;
    sb.from("clients").select("id,trade_name").neq("status", "archived").order("trade_name").then(({ data }: { data: Pick<Client, "id" | "trade_name">[] | null }) => setClients(data ?? []));
  }, [open, clientId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open || !f.client) { setMonths([]); return; }
    sb.from("content_months").select("*").eq("client_id", f.client).order("year", { ascending: false }).order("month", { ascending: false })
      .then(({ data }: { data: ContentMonth[] | null }) => { setMonths(data ?? []); if (!f.month && data?.[0]) setF((x) => ({ ...x, month: data[0]!.id })); });
  }, [open, f.client]); // eslint-disable-line react-hooks/exhaustive-deps

  const href = mode === "month"
    ? (f.month ? `/api/sheet?month=${f.month}` : null)
    : `/api/sheet?blank=1&year=${f.year}&m=${f.m}&rows=${f.rows}${f.client ? `&client=${f.client}` : ""}`;

  return (
    <Modal open={open} onClose={onClose} size="sm" title="Parrilla en Google Sheets"
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cerrar</Button>
        <a href={href ?? undefined} aria-disabled={!href} onClick={(e) => { if (!href) e.preventDefault(); }}>
          <Button variant="primary" disabled={!href}><FileSpreadsheet className="h-3.5 w-3.5" />Descargar hoja</Button>
        </a>
      </>}>
      <Tabs value={mode} onChange={setMode} className="mb-4" items={[{ value: "month", label: "Con el contenido del mes" }, { value: "blank", label: "En blanco" }]} />
      <div className="space-y-3">
        {!clientId && (
          <Field label={mode === "blank" ? "Cliente (opcional)" : "Cliente"}>
            <Select value={f.client} onChange={(e) => setF({ ...f, client: e.target.value, month: "" })}>
              <option value="">{mode === "blank" ? "Genérica ECCOLA" : "Selecciona…"}</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.trade_name}</option>)}
            </Select>
          </Field>
        )}
        {mode === "month" ? (
          <Field label="Parrilla">
            <Select value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })} disabled={!months.length}>
              {!months.length && <option value="">{f.client ? "Este cliente aún no tiene parrillas" : "Elige un cliente"}</option>}
              {months.map((m) => <option key={m.id} value={m.id}>{MONTHS[m.month - 1]} {m.year}</option>)}
            </Select>
          </Field>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <Field label="Mes"><Select value={f.m} onChange={(e) => setF({ ...f, m: Number(e.target.value) })}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</Select></Field>
            <Field label="Año"><Input type="number" value={f.year} onChange={(e) => setF({ ...f, year: Number(e.target.value) })} /></Field>
            <Field label="Filas"><Input type="number" min={1} max={60} value={f.rows} onChange={(e) => setF({ ...f, rows: Number(e.target.value) })} /></Field>
          </div>
        )}
        <div className="rounded-lg bg-crema-deep/60 p-3 text-xs leading-relaxed text-carbon/65">
          Mismo diseño que tu parrilla: número, fecha, formato, copy in, copy out, foto y comentarios/inspo{mode === "month" ? ", ya llenos con lo que hay en la app (incluye las fotos)" : ""}.
          <br /><b>Para abrirla en Google Sheets:</b> súbela a Google Drive → doble clic → <i>Abrir con Hojas de cálculo de Google</i> (o en Sheets: Archivo → Importar).
        </div>
      </div>
    </Modal>
  );
}
