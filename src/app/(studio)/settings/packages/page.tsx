"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData, useSession } from "@/lib/hooks";
import { Button, Field, Input, Modal, PageHeader, PageLoader, Textarea, Toggle } from "@/components/ui";
import { money } from "@/lib/utils";
import type { Package } from "@/lib/types";

export default function PackagesPage() {
  const { profile } = useSession();
  const [edit, setEdit] = useState<Partial<Package> | null>(null);
  const { data, loading, reload } = useData(async () => {
    const [p, c] = await Promise.all([
      supabaseBrowser().from("packages").select("*").order("position"),
      supabaseBrowser().from("clients").select("package_id").neq("status", "archived"),
    ]);
    const counts: Record<string, number> = {};
    ((c.data ?? []) as { package_id: string | null }[]).forEach((x) => { if (x.package_id) counts[x.package_id] = (counts[x.package_id] ?? 0) + 1; });
    return { packages: must(p) as Package[], counts };
  }, []);
  if (profile.role !== "admin") return <p className="text-sm text-carbon/55">Solo administración.</p>;

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Configuración" title="Paquetes" actions={<Button variant="primary" onClick={() => setEdit({ active: true, posts: 0, reels: 0, stories: 0, carousels_max: 0, position: (data?.packages.length ?? 0) + 1 })}><Plus className="h-3.5 w-3.5" />Paquete</Button>}>
        Los paquetes que ofreces. Asígnalos a cada cliente en <b>Cliente → Paquete y pagos</b>.
      </PageHeader>
      {loading || !data ? <PageLoader /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.packages.map((p) => (
            <button key={p.id} onClick={() => setEdit(p)} className={`rounded-[var(--radius-xl)] border border-line bg-white/60 p-5 text-left transition hover:border-carbon/25 ${p.active ? "" : "opacity-50"}`}>
              <p className="display text-2xl text-navy">{p.name}</p>
              <p className="mt-1 text-sm text-carbon/60">{p.summary}</p>
              <p className="mt-4 font-medium">{money(p.price)} <span className="text-xs font-normal text-carbon/45">/ mes</span></p>
              <p className="mt-1 text-xs text-carbon/45">{data.counts[p.id] ?? 0} cliente(s){p.active ? "" : " · archivado"}</p>
            </button>
          ))}
        </div>
      )}
      <PackageModal pkg={edit} onClose={() => setEdit(null)} onDone={reload} />
    </div>
  );
}

function PackageModal({ pkg, onClose, onDone }: { pkg: Partial<Package> | null; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState<Partial<Package>>({});
  const [key, setKey] = useState<string | null>(null);
  const k = pkg ? pkg.id ?? "new" : null;
  if (k !== key) { setKey(k); if (pkg) setF(pkg); }
  const [loading, setLoading] = useState(false);
  if (!pkg) return null;
  const num = (n: keyof Package) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [n]: Number(e.target.value) });
  const auto = `${f.posts ?? 0} posts · ${f.reels ?? 0} reel${f.reels === 1 ? "" : "s"} · ${f.stories ?? 0} historias`;
  return (
    <Modal open onClose={onClose} title={f.id ? `Editar ${f.name ?? "paquete"}` : "Nuevo paquete"} footer={<>
      <Button variant="ghost" onClick={onClose}>Cancelar</Button>
      <Button variant="primary" loading={loading} onClick={async () => {
        if (!f.name?.trim()) return toast.error("Ponle nombre");
        setLoading(true);
        const row = { name: f.name.trim(), summary: f.summary?.trim() || auto, description: f.description ?? null, posts: f.posts ?? 0, reels: f.reels ?? 0, stories: f.stories ?? 0, carousels_max: f.carousels_max ?? 0, price: f.price ?? null, position: f.position ?? 0, active: f.active ?? true };
        const sb = supabaseBrowser();
        const { error } = f.id ? await sb.from("packages").update(row).eq("id", f.id) : await sb.from("packages").insert(row);
        setLoading(false);
        if (error) return toast.error(error.message);
        toast.success("Paquete guardado"); onClose(); onDone();
      }}>Guardar</Button>
    </>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nombre"><Input value={f.name ?? ""} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Precio (MXN / mes)"><Input type="number" min={0} value={f.price ?? ""} onChange={(e) => setF({ ...f, price: e.target.value === "" ? null : Number(e.target.value) })} /></Field>
        </div>
        <div className="grid grid-cols-4 gap-3">
          <Field label="Posts"><Input type="number" min={0} value={f.posts ?? 0} onChange={num("posts")} /></Field>
          <Field label="Máx. carruseles"><Input type="number" min={0} value={f.carousels_max ?? 0} onChange={num("carousels_max")} /></Field>
          <Field label="Reels"><Input type="number" min={0} value={f.reels ?? 0} onChange={num("reels")} /></Field>
          <Field label="Historias"><Input type="number" min={0} value={f.stories ?? 0} onChange={num("stories")} /></Field>
        </div>
        <Field label="Resumen corto" hint={`Se ve debajo de cada cliente. Si lo dejas vacío: "${auto}"`}><Input value={f.summary ?? ""} onChange={(e) => setF({ ...f, summary: e.target.value })} placeholder={auto} /></Field>
        <Field label="Qué incluye" hint="Una línea por cada punto"><Textarea value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} className="min-h-[160px]" /></Field>
        <Toggle checked={f.active ?? true} onChange={(v) => setF({ ...f, active: v })} label="Disponible para asignar" />
      </div>
    </Modal>
  );
}
