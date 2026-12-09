"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Field, Input, Modal, Select } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { createPost } from "@/lib/content";
import { FORMATS, PLATFORMS, PROJECT_KINDS } from "@/lib/constants";
import { errMsg } from "@/lib/utils";
import type { Client, PostFormat, Template } from "@/lib/types";
import { applyPostTemplate } from "@/lib/templates";
import { updatePost } from "@/lib/content";

function useClients(open: boolean) {
  const [clients, setClients] = useState<Pick<Client, "id" | "trade_name">[]>([]);
  useEffect(() => {
    if (!open) return;
    supabaseBrowser().from("clients").select("id, trade_name").neq("status", "archived").order("trade_name")
      .then(({ data }: { data: Pick<Client, "id" | "trade_name">[] | null }) => setClients(data ?? []));
  }, [open]);
  return clients;
}

export function QuickPostModal({ open, onClose, clientId, date, monthId, onCreated }: {
  open: boolean; onClose: () => void; clientId?: string; date?: string; monthId?: string; onCreated?: (id: string) => void;
}) {
  const router = useRouter();
  const clients = useClients(open && !clientId);
  const [f, setF] = useState({ client_id: clientId ?? "", title: "", scheduled_date: date ?? "", format: "post" as PostFormat, platform: "instagram" });
  const [loading, setLoading] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [tpl, setTpl] = useState("");
  useEffect(() => { if (open) setF((x) => ({ ...x, client_id: clientId ?? x.client_id, scheduled_date: date ?? x.scheduled_date })); }, [open, clientId, date]);
  useEffect(() => {
    if (!open) return;
    supabaseBrowser().from("templates").select("*").in("kind", ["post", "carousel", "reel"]).order("name")
      .then(({ data }: { data: Template[] | null }) => setTemplates(data ?? []));
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.client_id) return toast.error("Elige un cliente");
    setLoading(true);
    try {
      const t = templates.find((x) => x.id === tpl);
      const base = t ? applyPostTemplate(t) : null;
      const p = await createPost({ ...f, format: base?.format ?? f.format, scheduled_date: f.scheduled_date || null, month_id: monthId });
      if (base) await updatePost(p.id, base);
      toast.success("Publicación creada");
      onClose();
      if (onCreated) onCreated(p.id); else router.push(`/clients/${p.client_id}/posts/${p.id}`);
    } catch (err) { toast.error(errMsg(err)); } finally { setLoading(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nueva publicación" size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" form="qp" type="submit" loading={loading}>Crear y editar</Button></>}>
      <form id="qp" onSubmit={submit} className="space-y-4">
        {!clientId && (
          <Field label="Cliente">
            <Select value={f.client_id} onChange={(e) => setF({ ...f, client_id: e.target.value })} required>
              <option value="">Selecciona…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.trade_name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Título interno"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Ej. Lanzamiento colección otoño" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha"><Input type="date" value={f.scheduled_date} onChange={(e) => setF({ ...f, scheduled_date: e.target.value })} /></Field>
          <Field label="Formato">
            <Select value={f.format} onChange={(e) => setF({ ...f, format: e.target.value as PostFormat })}>
              {Object.entries(FORMATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
        </div>
        {templates.length > 0 && (
          <Field label="Plantilla (opcional)">
            <Select value={tpl} onChange={(e) => setTpl(e.target.value)}><option value="">Sin plantilla</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
          </Field>
        )}
        <Field label="Plataforma">
          <Select value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}>
            {Object.entries(PLATFORMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
      </form>
    </Modal>
  );
}

export function QuickProjectModal({ open, onClose, clientId, onCreated }: { open: boolean; onClose: () => void; clientId?: string; onCreated?: () => void }) {
  const router = useRouter();
  const clients = useClients(open && !clientId);
  const [f, setF] = useState({ client_id: clientId ?? "", name: "", kind: PROJECT_KINDS[0]!, start_date: "", end_date: "" });
  const [loading, setLoading] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="Nuevo proyecto" size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" form="qpr" type="submit" loading={loading}>Crear proyecto</Button></>}>
      <form id="qpr" className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        const cid = clientId ?? f.client_id;
        if (!cid) return toast.error("Elige un cliente");
        setLoading(true);
        const { data, error } = await supabaseBrowser().from("projects").insert({
          client_id: cid, name: f.name, kind: f.kind, start_date: f.start_date || null, end_date: f.end_date || null, status: "planning",
        }).select("id").single();
        setLoading(false);
        if (error) return toast.error(error.message);
        toast.success("Proyecto creado");
        onClose();
        if (onCreated) onCreated(); else router.push(`/projects/${(data as { id: string }).id}`);
      }}>
        {!clientId && (
          <Field label="Cliente">
            <Select value={f.client_id} onChange={(e) => setF({ ...f, client_id: e.target.value })} required>
              <option value="">Selecciona…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.trade_name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Nombre"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Tipo">
          <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{PROJECT_KINDS.map((k) => <option key={k}>{k}</option>)}</Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Inicio"><Input type="date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} /></Field>
          <Field label="Fin"><Input type="date" value={f.end_date} min={f.start_date || undefined} onChange={(e) => setF({ ...f, end_date: e.target.value })} /></Field>
        </div>
      </form>
    </Modal>
  );
}
