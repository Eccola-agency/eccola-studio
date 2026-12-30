"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Building2, Plus, Search } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData, useSession } from "@/lib/hooks";
import { Button, Empty, Input, PageHeader, PageLoader, Tabs } from "@/components/ui";
import { NewClientModal } from "@/components/clients/NewClientModal";
import { useSignedUrls } from "@/lib/storage";
import { cn, fmtDate } from "@/lib/utils";
import type { Client } from "@/lib/types";

type Row = Client & { client_brand: { logo_path: string | null } | null; posts: { count: number }[]; packages: { name: string; summary: string | null } | null };

export default function ClientsPage() {
  const { profile } = useSession();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"active" | "paused" | "archived">("active");
  const { data, loading } = useData(async () =>
    must(await supabaseBrowser().from("clients").select("*, client_brand(logo_path), posts(count), packages(name,summary)").order("trade_name")) as Row[], []);
  const logos = useSignedUrls((data ?? []).map((c) => c.client_brand?.logo_path));
  const list = useMemo(() => (data ?? []).filter((c) => c.status === tab && (!q || c.trade_name.toLowerCase().includes(q.toLowerCase()) || c.industry?.toLowerCase().includes(q.toLowerCase()))), [data, q, tab]);

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Marcas" title="Clientes" actions={profile.role === "admin" && <Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" />Nuevo cliente</Button>}>
        Cada marca tiene su espacio privado: identidad, parrillas, grid, archivos y aprobaciones.
      </PageHeader>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} items={[{ value: "active", label: "Activos" }, { value: "paused", label: "En pausa" }, { value: "archived", label: "Archivados" }]} />
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-carbon/35" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar marca o giro" className="pl-8" />
        </div>
      </div>
      {loading ? <PageLoader /> : list.length === 0 ? (
        <Empty icon={<Building2 className="h-8 w-8" />} title={q ? "Sin resultados" : "Aún no hay clientes aquí"}
          action={profile.role === "admin" && !q && tab === "active" && <Button variant="primary" onClick={() => setOpen(true)}>Crear el primer cliente</Button>}>
          {profile.role === "admin" ? "Crea un cliente para empezar a planear su contenido." : "Pide a administración que te asigne marcas."}
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const logo = c.client_brand?.logo_path ? logos[c.client_brand.logo_path] : null;
            return (
              <Link key={c.id} href={`/clients/${c.id}`} className="group relative overflow-hidden rounded-[var(--radius-xl)] border border-line bg-white/60 p-5 transition hover:border-carbon/20 hover:bg-white">
                <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: c.accent_color ?? "#EB3772" }} />
                <div className="flex items-start gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-crema">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {logo ? <img src={logo} alt="" className="h-full w-full object-contain p-1.5" /> : <span className="display text-xl text-navy">{c.trade_name[0]}</span>}
                  </div>
                  <div className="min-w-0">
                    <p className="display truncate text-lg text-navy">{c.trade_name}</p>
                    <p className="truncate text-xs text-carbon/50">{c.industry || "Sin giro"}</p>
                    {c.packages ? (
                      <p className="mt-1.5 truncate text-xs"><span className="rounded bg-navy px-1.5 py-0.5 font-medium text-crema">{c.packages.name}</span> <span className="text-carbon/55">{c.packages.summary}</span></p>
                    ) : <p className="mt-1.5 text-[11px] text-carbon/35">Sin paquete asignado</p>}
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between text-[11px] text-carbon/45">
                  <span>{c.posts?.[0]?.count ?? 0} publicaciones</span>
                  <span className={cn(c.start_date ? "" : "opacity-0")}>Desde {fmtDate(c.start_date, "MMM yyyy")}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      <NewClientModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
