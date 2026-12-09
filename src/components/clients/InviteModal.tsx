"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Field, Input, Modal, Select } from "@/components/ui";
import { inviteUser } from "@/app/actions/users";
import type { AppRole, Client } from "@/lib/types";

export function InviteModal({ open, onClose, clientId, defaultRole = "collaborator", clients = [], onDone }: {
  open: boolean; onClose: () => void; clientId?: string; defaultRole?: AppRole; clients?: Pick<Client, "id" | "trade_name">[]; onDone: () => void;
}) {
  const [f, setF] = useState({ email: "", full_name: "", role: defaultRole, client_id: clientId ?? "" });
  const [loading, setLoading] = useState(false);
  return (
    <Modal open={open} onClose={onClose} size="sm" title={f.role === "client" ? "Invitar usuario cliente" : "Invitar al equipo"}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={loading} onClick={async () => {
        setLoading(true);
        const r = await inviteUser({ email: f.email, full_name: f.full_name || undefined, role: f.role, client_id: f.client_id || null });
        setLoading(false);
        if (!r.ok) return toast.error(r.error);
        toast.success(r.message); onClose(); onDone(); setF({ ...f, email: "", full_name: "" });
      }}>Enviar invitación</Button></>}>
      <div className="space-y-4">
        <Field label="Correo"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoFocus /></Field>
        <Field label="Nombre"><Input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
        {!clientId && (
          <Field label="Rol">
            <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as AppRole })}>
              <option value="collaborator">Colaborador ECCOLA</option><option value="admin">Administrador ECCOLA</option><option value="client">Cliente</option>
            </Select>
          </Field>
        )}
        {clientId && (
          <Field label="Tipo de acceso">
            <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as AppRole })}><option value="client">Cliente (portal)</option><option value="collaborator">Colaborador ECCOLA</option></Select>
          </Field>
        )}
        {!clientId && (f.role === "client" || f.role === "collaborator") && clients.length > 0 && (
          <Field label={f.role === "client" ? "Marca" : "Asignar a marca (opcional)"}>
            <Select value={f.client_id} onChange={(e) => setF({ ...f, client_id: e.target.value })}><option value="">—</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.trade_name}</option>)}</Select>
          </Field>
        )}
        <p className="text-xs text-carbon/45">Recibirá un correo para definir su contraseña. Los clientes solo verán su propia marca.</p>
      </div>
    </Modal>
  );
}
