"use client";
import { use, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Plug, Plus, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Button, Empty, Field, Input, Modal, PageHeader, PageLoader, Select, Textarea, useConfirm } from "@/components/ui";
import { PLATFORMS } from "@/lib/constants";
import { socialUrl } from "@/lib/utils";
import type { Profile, SocialAccount } from "@/lib/types";

const STATUS = { manual: "Gestión manual", connected: "Conectada por API", error: "Error de conexión", disconnected: "Desconectada" };

export default function SocialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [edit, setEdit] = useState<Partial<SocialAccount> | null>(null);
  const { confirm, node } = useConfirm();
  const sb = supabaseBrowser();
  const { data, loading, reload } = useData(async () => {
    const [a, t] = await Promise.all([sb.from("social_accounts").select("*").eq("client_id", id).order("platform"), sb.from("profiles").select("*").in("role", ["admin", "collaborator"])]);
    return { accounts: must(a) as SocialAccount[], team: (t.data ?? []) as Profile[] };
  }, [id]);

  async function save() {
    if (!edit?.platform) return toast.error("Elige la red");
    const payload = { client_id: id, platform: edit.platform, username: edit.username || null, url: edit.url || null, account_type: edit.account_type || null, owner_id: edit.owner_id || null, notes: edit.notes || null, connection_status: edit.connection_status ?? "manual" };
    const { error } = edit.id ? await sb.from("social_accounts").update(payload).eq("id", edit.id) : await sb.from("social_accounts").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Guardado"); setEdit(null); reload();
  }

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Canales" title="Redes sociales" actions={<Button variant="primary" onClick={() => setEdit({ platform: "instagram", connection_status: "manual" })}><Plus className="h-3.5 w-3.5" />Cuenta</Button>}>
        Registro de cuentas de la marca. La publicación directa requiere conectar APIs oficiales; mientras tanto, la gestión es manual y así se indica en cada publicación.
      </PageHeader>
      {loading || !data ? <PageLoader /> : data.accounts.length === 0 ? <Empty title="Sin cuentas registradas" action={<Button variant="primary" onClick={() => setEdit({ platform: "instagram" })}>Registrar cuenta</Button>} /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.accounts.map((a) => {
            const url = socialUrl(a.platform, a.url || a.username);
            const owner = data.team.find((t) => t.id === a.owner_id);
            return (
              <div key={a.id} className="rounded-xl border border-line bg-white/60 p-5">
                <div className="flex items-start justify-between">
                  <div><p className="eyebrow">{PLATFORMS[a.platform] ?? a.platform}</p><p className="display mt-1 text-xl text-navy">{a.username ?? "—"}</p></div>
                  {url && <a href={url} target="_blank" rel="noreferrer" className="text-carbon/40 hover:text-rosa"><ExternalLink className="h-4 w-4" /></a>}
                </div>
                <p className="mt-3 text-xs text-carbon/55">{a.account_type ?? "Tipo no especificado"} · {STATUS[a.connection_status]}</p>
                {owner && <p className="text-xs text-carbon/45">Responsable: {owner.full_name ?? owner.email}</p>}
                {a.notes && <p className="mt-2 line-clamp-3 text-xs text-carbon/60">{a.notes}</p>}
                <div className="mt-4 flex gap-1">
                  <Button size="sm" onClick={() => setEdit(a)}>Editar</Button>
                  <Button size="sm" variant="ghost" title="Conexión por API" onClick={() => toast.info("Conexión oficial pendiente: requiere app de Meta/TikTok/LinkedIn aprobada y credenciales OAuth. Ver README, sección 7.")}><Plug className="h-3.5 w-3.5" />Conectar API</Button>
                  <Button size="icon" variant="ghost" className="ml-auto" onClick={async () => { if (await confirm("¿Eliminar cuenta?")) { await sb.from("social_accounts").delete().eq("id", a.id); reload(); } }}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} size="sm" title={edit?.id ? "Editar cuenta" : "Nueva cuenta"} footer={<Button variant="primary" onClick={save}>Guardar</Button>}>
        {edit && (
          <div className="space-y-3">
            <Field label="Red"><Select value={edit.platform} onChange={(e) => setEdit({ ...edit, platform: e.target.value })}>{Object.entries(PLATFORMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Usuario"><Input value={edit.username ?? ""} onChange={(e) => setEdit({ ...edit, username: e.target.value })} placeholder="@marca" /></Field>
            <Field label="URL"><Input value={edit.url ?? ""} onChange={(e) => setEdit({ ...edit, url: e.target.value })} /></Field>
            <Field label="Tipo de cuenta"><Input value={edit.account_type ?? ""} onChange={(e) => setEdit({ ...edit, account_type: e.target.value })} placeholder="Empresa, creador, personal…" /></Field>
            <Field label="Estado de conexión"><Select value={edit.connection_status} onChange={(e) => setEdit({ ...edit, connection_status: e.target.value as SocialAccount["connection_status"] })}><option value="manual">Gestión manual</option><option value="disconnected">Desconectada</option></Select></Field>
            <Field label="Responsable"><Select value={edit.owner_id ?? ""} onChange={(e) => setEdit({ ...edit, owner_id: e.target.value })}><option value="">—</option>{data?.team.map((t) => <option key={t.id} value={t.id}>{t.full_name ?? t.email}</option>)}</Select></Field>
            <Field label="Notas"><Textarea value={edit.notes ?? ""} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} placeholder="Accesos en gestor de contraseñas, horarios, restricciones…" /></Field>
            <p className="text-[11px] text-carbon/45">No guardes contraseñas aquí.</p>
          </div>
        )}
      </Modal>
      {node}
    </div>
  );
}
