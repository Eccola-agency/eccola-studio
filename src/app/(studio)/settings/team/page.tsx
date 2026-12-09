"use client";
import { useState } from "react";
import { toast } from "sonner";
import { UserPlus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData, useSession } from "@/lib/hooks";
import { Avatar, Button, PageHeader, PageLoader, Select, Tabs } from "@/components/ui";
import { InviteModal } from "@/components/clients/InviteModal";
import { cn, fmtDate } from "@/lib/utils";
import type { AppRole, Client, ClientMember, Profile } from "@/lib/types";

export default function TeamPage() {
  const { profile: me } = useSession();
  const [tab, setTab] = useState<"staff" | "client">("staff");
  const [invite, setInvite] = useState(false);
  const { data, loading, reload } = useData(async () => {
    const sb = supabaseBrowser();
    const [p, m, c] = await Promise.all([sb.from("profiles").select("*").order("created_at"), sb.from("client_members").select("*"), sb.from("clients").select("id,trade_name").order("trade_name")]);
    return { profiles: must(p) as Profile[], members: must(m) as ClientMember[], clients: must(c) as Pick<Client, "id" | "trade_name">[] };
  }, []);
  if (me.role !== "admin") return <p className="text-sm text-carbon/55">Solo administración.</p>;

  async function update(id: string, patch: Partial<Profile>) {
    const { error } = await supabaseBrowser().from("profiles").update(patch).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Actualizado"); reload();
  }
  const list = (data?.profiles ?? []).filter((p) => (tab === "staff" ? p.role !== "client" : p.role === "client"));
  const clientsOf = (uid: string) => (data?.members ?? []).filter((m) => m.user_id === uid).map((m) => data!.clients.find((c) => c.id === m.client_id)?.trade_name).filter(Boolean).join(", ");

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Configuración" title="Equipo y accesos" actions={<Button variant="primary" onClick={() => setInvite(true)}><UserPlus className="h-3.5 w-3.5" />Invitar</Button>}>
        Roles globales. Las marcas asignadas y permisos finos de cada colaborador se ajustan en <b>Cliente → Accesos</b>.
      </PageHeader>
      <Tabs value={tab} onChange={setTab} className="mb-5" items={[{ value: "staff", label: "Equipo ECCOLA" }, { value: "client", label: "Usuarios cliente" }]} />
      {loading || !data ? <PageLoader /> : (
        <ul className="divide-y divide-line border-y border-line">
          {list.map((p) => (
            <li key={p.id} className={cn("flex flex-wrap items-center gap-4 py-3", !p.is_active && "opacity-50")}>
              <Avatar name={p.full_name ?? p.email} size={32} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.full_name ?? "—"}</p><p className="truncate text-xs text-carbon/45">{p.email} · desde {fmtDate(p.created_at, "MMM yyyy")}</p></div>
              <span className="w-56 truncate text-xs text-carbon/55">{p.role === "admin" ? "Todas las marcas" : clientsOf(p.id) || "Sin marcas asignadas"}</span>
              <Select value={p.role} disabled={p.id === me.id} onChange={(e) => update(p.id, { role: e.target.value as AppRole })} className="h-8 w-40 text-xs">
                <option value="admin">Administrador</option><option value="collaborator">Colaborador</option><option value="client">Cliente</option>
              </Select>
              {p.id !== me.id && <Button size="sm" variant="ghost" onClick={() => update(p.id, { is_active: !p.is_active })}>{p.is_active ? "Desactivar" : "Activar"}</Button>}
            </li>
          ))}
          {list.length === 0 && <li className="py-10 text-center text-sm text-carbon/45">Sin usuarios en esta categoría.</li>}
        </ul>
      )}
      <InviteModal open={invite} onClose={() => setInvite(false)} defaultRole={tab === "client" ? "client" : "collaborator"} clients={data?.clients} onDone={reload} />
    </div>
  );
}
