"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Archive, ExternalLink, Mail, MessageCircle, Phone, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useAutosave, useData, useSession } from "@/lib/hooks";
import { Button, Field, Input, PageHeader, PageLoader, SaveIndicator, Select, Textarea, useConfirm, StatusBadge } from "@/components/ui";
import { MONTHS } from "@/lib/constants";
import { fmtDate, normalizeUrl, whatsappUrl } from "@/lib/utils";
import { describe } from "@/lib/activity";
import type { Activity, Client, ClientInternal, ContentMonth, Post } from "@/lib/types";

export default function ClientOverview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { profile } = useSession();
  const isAdmin = profile.role === "admin";
  const { confirm, node } = useConfirm();

  const { data, loading } = useData(async () => {
    const sb = supabaseBrowser();
    const [c, i, m, p, a] = await Promise.all([
      sb.from("clients").select("*, packages(name,summary)").eq("id", id).single(),
      sb.from("client_internal").select("*").eq("client_id", id).maybeSingle(),
      sb.from("content_months").select("*").eq("client_id", id).order("year", { ascending: false }).order("month", { ascending: false }),
      sb.from("posts").select("id,status,title,scheduled_date,client_id").eq("client_id", id).neq("status", "archived"),
      sb.from("activity").select("*, profiles:actor_id(full_name,email)").eq("client_id", id).order("created_at", { ascending: false }).limit(15),
    ]);
    const cl = must(c) as Client & { packages?: { name: string; summary: string | null } | null };
    const pkgInfo = cl.packages ?? null; delete cl.packages;
    return { pkgInfo, client: cl as Client, internal: i.data as ClientInternal | null, months: (m.data ?? []) as ContentMonth[], posts: (p.data ?? []) as Post[], activity: (a.data ?? []) as Activity[] };
  }, [id]);

  const [form, setForm] = useState<Client | null>(null);
  const [notes, setNotes] = useState<ClientInternal | null>(null);
  useEffect(() => { if (data) { setForm(data.client); setNotes(data.internal); } }, [data]);

  const saveState = useAutosave(form, async (v) => {
    if (!v || !isAdmin) return;
    if (!v.trade_name.trim()) throw new Error("El nombre comercial no puede quedar vacío");
    const { id: _id, created_at: _c, updated_at: _u, ...rest } = v; void _id; void _c; void _u;
    must(await supabaseBrowser().from("clients").update(rest).eq("id", id).select("id").single());
  });
  const notesState = useAutosave(notes, async (v) => {
    if (!v || !isAdmin) return;
    must(await supabaseBrowser().from("client_internal").update({ notes: v.notes, monthly_fee: v.monthly_fee, internal_costs: v.internal_costs }).eq("client_id", id).select("client_id").single());
  });

  if (loading || !data || !form) return <PageLoader />;
  const set = (k: keyof Client) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value || null } as Client);
  const pending = data.posts.filter((p) => p.status === "pending_client" || p.status === "changes_requested");
  const wa = whatsappUrl(form.whatsapp);

  return (
    <div className="animate-in">
      <PageHeader eyebrow={form.industry ?? "Cliente"} title={form.trade_name}
        actions={<>
          <SaveIndicator state={saveState} />
          {form.email && <a href={`mailto:${form.email}`}><Button size="icon" variant="ghost" title="Correo"><Mail className="h-4 w-4" /></Button></a>}
          {form.phone && <a href={`tel:${form.phone}`}><Button size="icon" variant="ghost" title="Llamar"><Phone className="h-4 w-4" /></Button></a>}
          {wa && <a href={wa} target="_blank" rel="noreferrer"><Button size="icon" variant="ghost" title="WhatsApp"><MessageCircle className="h-4 w-4" /></Button></a>}
          {normalizeUrl(form.website) && <a href={normalizeUrl(form.website)!} target="_blank" rel="noreferrer"><Button size="icon" variant="ghost" title="Sitio web"><ExternalLink className="h-4 w-4" /></Button></a>}
          <Link href={`/clients/${id}/content`}><Button variant="primary">Abrir parrilla</Button></Link>
        </>}>
        {form.contact_name && <>Contacto: {form.contact_name} · </>}Cliente desde {fmtDate(form.start_date, "MMMM yyyy")}
        <Link href={`/clients/${id}/billing`} className="mt-2 flex w-fit items-center gap-2 text-xs hover:opacity-80">
          {data.pkgInfo ? <><span className="rounded bg-navy px-1.5 py-0.5 font-medium text-crema">{data.pkgInfo.name}</span><span className="text-carbon/60">{data.pkgInfo.summary}</span></> : <span className="text-rosa">Asignar paquete →</span>}
        </Link>
      </PageHeader>

      <div className="grid gap-10 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-10">
          <section>
            <h2 className="display mb-4 text-xl text-navy">Parrillas</h2>
            {data.months.length === 0 ? <p className="text-sm text-carbon/45">Aún no hay parrillas. <Link className="link" href={`/clients/${id}/content`}>Crea la primera</Link>.</p> : (
              <div className="flex flex-wrap gap-2">
                {data.months.map((m) => (
                  <Link key={m.id} href={`/clients/${id}/content?y=${m.year}&m=${m.month}`} className="rounded-full border border-line bg-white/60 px-3.5 py-1.5 text-sm hover:border-rosa hover:text-rosa">
                    {MONTHS[m.month - 1]} {m.year}
                  </Link>
                ))}
              </div>
            )}
          </section>

          {pending.length > 0 && (
            <section>
              <h2 className="display mb-4 text-xl text-navy">Con el cliente</h2>
              <ul className="divide-y divide-line border-y border-line">
                {pending.map((p) => (
                  <li key={p.id}><Link href={`/clients/${id}/posts/${p.id}`} className="flex items-center justify-between py-2.5 text-sm hover:text-rosa"><span>{p.title}</span><StatusBadge status={p.status} /></Link></li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="display mb-4 text-xl text-navy">Información comercial</h2>
            <fieldset disabled={!isAdmin} className="grid gap-4 sm:grid-cols-2">
              <Field label="Nombre comercial"><Input value={form.trade_name} onChange={(e) => setForm({ ...form, trade_name: e.target.value })} /></Field>
              <Field label="Nombre legal"><Input value={form.legal_name ?? ""} onChange={set("legal_name")} /></Field>
              <Field label="Giro empresarial"><Input value={form.industry ?? ""} onChange={set("industry")} /></Field>
              <Field label="Nombre para el saludo del portal" hint={`Se verá "Hola, ${form.greeting_name || form.trade_name.split(" ")[0]}."`}><Input value={form.greeting_name ?? ""} onChange={set("greeting_name")} placeholder={form.trade_name.split(" ")[0]} /></Field>
              <Field label="Estado">
                <Select value={form.status} onChange={set("status")}>
                  <option value="active">Activo</option><option value="paused">En pausa</option><option value="archived">Archivado</option>
                </Select>
              </Field>
              <Field label="Descripción de la marca" className="sm:col-span-2"><Textarea value={form.description ?? ""} onChange={set("description")} /></Field>
              <Field label="Contacto principal"><Input value={form.contact_name ?? ""} onChange={set("contact_name")} /></Field>
              <Field label="Correo"><Input type="email" value={form.email ?? ""} onChange={set("email")} /></Field>
              <Field label="Teléfono"><Input value={form.phone ?? ""} onChange={set("phone")} /></Field>
              <Field label="WhatsApp" hint="Con lada internacional, ej. 52 614…"><Input value={form.whatsapp ?? ""} onChange={set("whatsapp")} /></Field>
              <Field label="Sitio web"><Input value={form.website ?? ""} onChange={set("website")} /></Field>
              <Field label="Inicio del servicio"><Input type="date" value={form.start_date ?? ""} onChange={set("start_date")} /></Field>
              <Field label="Dirección" className="sm:col-span-2"><Input value={form.address ?? ""} onChange={set("address")} /></Field>
            </fieldset>
            <p className="mt-3 text-xs text-carbon/40">Las redes sociales se administran en <Link href={`/clients/${id}/social`} className="link">Redes sociales</Link>.</p>
          </section>
        </div>

        <aside className="space-y-10">
          {notes && (
            <section className="rounded-[var(--radius-xl)] border border-line bg-white/50 p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-navy">Notas internas</h2>
                <span className="flex items-center gap-2"><SaveIndicator state={notesState} /><span className="rounded bg-carbon/5 px-1.5 py-0.5 text-[10px] text-carbon/50">Solo ECCOLA</span></span>
              </div>
              <fieldset disabled={!isAdmin} className="space-y-3">
                <Textarea value={notes.notes ?? ""} onChange={(e) => setNotes({ ...notes, notes: e.target.value })} placeholder="Acuerdos, contexto, preferencias…" className="min-h-[120px]" />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Iguala mensual"><Input type="number" min={0} step="0.01" value={notes.monthly_fee ?? ""} onChange={(e) => setNotes({ ...notes, monthly_fee: e.target.value ? Number(e.target.value) : null })} /></Field>
                  <Field label="Costos internos"><Input value={notes.internal_costs ?? ""} onChange={(e) => setNotes({ ...notes, internal_costs: e.target.value })} /></Field>
                </div>
              </fieldset>
            </section>
          )}
          <section>
            <h2 className="display mb-4 text-xl text-navy">Historial</h2>
            {data.activity.length === 0 ? <p className="text-sm text-carbon/45">Sin actividad todavía.</p> : (
              <ul className="space-y-3 border-l border-line pl-4">
                {data.activity.map((a) => (
                  <li key={a.id} className="relative text-[13px]">
                    <span className="absolute -left-[19px] top-1.5 h-1.5 w-1.5 rounded-full bg-lima" />
                    {describe(a)}
                    <span className="block text-[11px] text-carbon/35">{a.profiles?.full_name ?? "Sistema"} · {fmtDate(a.created_at, "d MMM, HH:mm")}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {isAdmin && (
            <section className="flex flex-wrap gap-2 border-t border-line pt-6">
              {form.status !== "archived" && <Button size="sm" onClick={() => setForm({ ...form, status: "archived" })}><Archive className="h-3.5 w-3.5" />Archivar</Button>}
              <Button size="sm" variant="danger" onClick={async () => {
                if (!(await confirm(`¿Eliminar ${form.trade_name}?`, "Se eliminarán permanentemente sus parrillas, publicaciones, comentarios, aprobaciones y registros. Los archivos en Storage deben borrarse desde la biblioteca. Considera archivar en su lugar."))) return;
                const { error } = await supabaseBrowser().from("clients").delete().eq("id", id);
                if (error) return toast.error(error.message);
                toast.success("Cliente eliminado");
                router.replace("/clients");
              }}><Trash2 className="h-3.5 w-3.5" />Eliminar cliente</Button>
            </section>
          )}
        </aside>
      </div>
      {node}
    </div>
  );
}
