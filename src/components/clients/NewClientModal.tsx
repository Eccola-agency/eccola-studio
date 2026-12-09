"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Field, Input, Modal } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";

const ACCENTS = ["#EB3772", "#C8D25E", "#152C44", "#252727"];

export function NewClientModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({ trade_name: "", industry: "", contact_name: "", email: "", start_date: "", accent_color: ACCENTS[0]! });
  const [loading, setLoading] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="Nuevo cliente" size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" type="submit" form="nc" loading={loading}>Crear cliente</Button></>}>
      <form id="nc" className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        if (!f.trade_name.trim()) return toast.error("El nombre comercial es obligatorio");
        if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) return toast.error("Correo no válido");
        setLoading(true);
        const { data, error } = await supabaseBrowser().from("clients").insert({
          trade_name: f.trade_name.trim(), industry: f.industry || null, contact_name: f.contact_name || null,
          email: f.email || null, start_date: f.start_date || null, accent_color: f.accent_color,
        }).select("id").single();
        setLoading(false);
        if (error) return toast.error(error.message);
        toast.success("Cliente creado");
        onClose();
        router.push(`/clients/${(data as { id: string }).id}/brand`);
      }}>
        <Field label="Nombre comercial"><Input autoFocus required value={f.trade_name} onChange={(e) => setF({ ...f, trade_name: e.target.value })} /></Field>
        <Field label="Giro"><Input value={f.industry} onChange={(e) => setF({ ...f, industry: e.target.value })} placeholder="Restaurante, moda, salud…" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Contacto principal"><Input value={f.contact_name} onChange={(e) => setF({ ...f, contact_name: e.target.value })} /></Field>
          <Field label="Correo"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        </div>
        <Field label="Inicio del servicio"><Input type="date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} /></Field>
        <div>
          <span className="label">Color de identificación interna</span>
          <div className="flex items-center gap-2">
            {ACCENTS.map((c) => (
              <button key={c} type="button" onClick={() => setF({ ...f, accent_color: c })}
                className={`h-7 w-7 rounded-full ring-offset-2 ring-offset-crema transition ${f.accent_color === c ? "ring-2 ring-navy" : ""}`} style={{ background: c }} aria-label={c} />
            ))}
            <input type="color" value={f.accent_color} onChange={(e) => setF({ ...f, accent_color: e.target.value })} className="h-7 w-9 cursor-pointer rounded border border-line bg-transparent" />
          </div>
        </div>
      </form>
    </Modal>
  );
}
