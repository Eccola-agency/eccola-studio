"use client";
import { use, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Trash2, UserPlus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData, useSession } from "@/lib/hooks";
import { Avatar, Button, PageHeader, PageLoader, Select, useConfirm } from "@/components/ui";
import { InviteModal } from "@/components/clients/InviteModal";
import type { ClientMember, Profile } from "@/lib/types";

const PERMS: [keyof ClientMember, string][] = [["can_edit_content", "Contenido"], ["can_change_status", "Estados"], ["can_manage_files", "Archivos"], ["can_manage_tasks", "Tareas/proyectos"]];

export default function ClientTeam({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { profile } = useSession();
  const isAdmin = profile.role === "admin";
  const [invite, setInvite] = useState(false);
  const [add, setAdd] = useState("");
  const { confirm, node } = useConfirm();
  const sb = supabaseBrowser();
  const { data, loading, reload } = useData(async () => {
    const [m, staff] = await Promise.all([
      sb.from("client_members").select("*, profiles:user_id(*)").eq("client_id", id),
      sb.from("profiles").select("*").eq("role", "collaborator").eq("is_active", true),
    ]);
    return { members: must(m) as (ClientMember & { profiles: Profile })[], staff: (staff.data ?? []) as Profile[] };
  }, [id]);

  async function setPerm(m: ClientMember, k: keyof ClientMember, v: boolean) {
    const { error } = await sb.from("client_members").update({ [k]: v }).eq("client_id", id).eq("user_id", m.user_id);
    if (error) toast.error(error.message); else reload();
  }
  const collaborators = (data?.members ?? []).filter((m) => m.member_role === "collaborator");
  const clientUsers = (data?.members ?? []).filter((m) => m.member_role === "client");
  const available = (data?.staff ?? []).filter((s) => !collaborators.some((c) => c.user_id === s.id));

  const remove = async (m: ClientMember & { profiles: Profile }) => {
    if (!(await confirm(`¿Quitar acceso a ${m.profiles.full_name ?? m.profiles.email}?`, "Dejará de ver esta marca de inmediato.", "Quitar acceso"))) return;
    const { error } = await sb.from("client_members").delete().eq("client_id", id).eq("user_id", m.user_id);
    if (error) toast.error(error.message); else reload();
  };

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Seguridad" title="Accesos" actions={isAdmin && <>
        <a href="/portal" target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="h-3.5 w-3.5" />Ver portal</Button></a>
        <Button variant="primary" onClick={() => setInvite(true)}><UserPlus className="h-3.5 w-3.5" />Invitar cliente</Button>
      </>}>
        Quién trabaja esta marca y quién del cliente entra a su portal. Los permisos se aplican en la base de datos.
      </PageHeader>
      {loading || !data ? <PageLoader /> : (
        <div className="space-y-12">
          <section>
            <h2 className="display mb-4 text-xl text-navy">Equipo ECCOLA asignado</h2>
            <p className="mb-3 text-xs text-carbon/45">Los administradores tienen acceso completo a todas las marcas.</p>
            <ul className="divide-y divide-line border-y border-line">
              {collaborators.map((m) => (
                <li key={m.user_id} className="flex flex-wrap items-center gap-4 py-3">
                  <Avatar name={m.profiles.full_name ?? m.profiles.email} />
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium">{m.profiles.full_name ?? m.profiles.email}</p><p className="text-xs text-carbon/45">{m.profiles.email}</p></div>
                  <div className="flex flex-wrap gap-3">
                    {PERMS.map(([k, l]) => <label key={k} className="flex items-center gap-1.5 text-xs text-carbon/60"><input type="checkbox" className="accent-navy" disabled={!isAdmin} checked={m[k] as boolean} onChange={(e) => setPerm(m, k, e.target.checked)} />{l}</label>)}
                  </div>
                  {isAdmin && <Button size="icon" variant="ghost" onClick={() => remove(m)}><Trash2 className="h-3.5 w-3.5" /></Button>}
                </li>
              ))}
              {collaborators.length === 0 && <li className="py-6 text-sm text-carbon/45">Sin colaboradores asignados.</li>}
            </ul>
            {isAdmin && available.length > 0 && (
              <div className="mt-3 flex gap-2">
                <Select value={add} onChange={(e) => setAdd(e.target.value)} className="h-9 w-64 text-sm"><option value="">Asignar colaborador…</option>{available.map((s) => <option key={s.id} value={s.id}>{s.full_name ?? s.email}</option>)}</Select>
                <Button disabled={!add} onClick={async () => { const { error } = await sb.from("client_members").insert({ client_id: id, user_id: add, member_role: "collaborator" }); if (error) toast.error(error.message); else { setAdd(""); reload(); } }}>Asignar</Button>
              </div>
            )}
          </section>
          <section>
            <h2 className="display mb-4 text-xl text-navy">Usuarios del cliente</h2>
            <ul className="divide-y divide-line border-y border-line">
              {clientUsers.map((m) => (
                <li key={m.user_id} className="flex items-center gap-4 py-3">
                  <Avatar name={m.profiles.full_name ?? m.profiles.email} className="bg-rosa" />
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium">{m.profiles.full_name ?? m.profiles.email}</p><p className="text-xs text-carbon/45">{m.profiles.email}{!m.profiles.is_active && " · desactivado"}</p></div>
                  <span className="text-xs text-carbon/50">Ver, comentar, aprobar y descargar</span>
                  {isAdmin && <Button size="icon" variant="ghost" onClick={() => remove(m)}><Trash2 className="h-3.5 w-3.5" /></Button>}
                </li>
              ))}
              {clientUsers.length === 0 && <li className="py-6 text-sm text-carbon/45">Nadie del cliente tiene acceso todavía.</li>}
            </ul>
          </section>
        </div>
      )}
      <InviteModal open={invite} onClose={() => setInvite(false)} clientId={id} defaultRole="client" onDone={reload} />
      {node}
    </div>
  );
}
