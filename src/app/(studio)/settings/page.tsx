"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ExternalLink, FileSpreadsheet, Mail, MessageCircle, Plus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useAutosave, useData, useSession } from "@/lib/hooks";
import { Button, Field, Input, PageHeader, PageLoader, SaveIndicator, Textarea } from "@/components/ui";
import { DropZone, ImageSlot } from "@/components/ui/upload";
import { normalizeUrl, socialUrl, whatsappUrl } from "@/lib/utils";
import type { AgencySettings } from "@/lib/types";

const SOCIAL: [keyof AgencySettings, string, string][] = [
  ["instagram", "Instagram", "instagram"], ["facebook", "Facebook", "facebook"], ["tiktok", "TikTok", "tiktok"], ["linkedin", "LinkedIn", "linkedin"],
];

export default function IdentityPage() {
  const { profile } = useSession();
  const { data, loading } = useData(async () => must(await supabaseBrowser().from("agency_settings").select("*").eq("id", 1).single()) as AgencySettings, []);
  const [a, setA] = useState<AgencySettings | null>(null);
  useEffect(() => { if (data) setA(data); }, [data]);
  const state = useAutosave(a, async (v) => {
    if (!v) return;
    const { id: _i, updated_at: _u, ...rest } = v; void _i; void _u;
    must(await supabaseBrowser().from("agency_settings").update({ ...rest, updated_at: new Date().toISOString() }).eq("id", 1).select("id").single());
  });
  if (profile.role !== "admin") return <p className="text-sm text-carbon/55">Solo administración puede editar la identidad corporativa.</p>;
  if (loading || !a) return <PageLoader />;
  const set = (k: keyof AgencySettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setA({ ...a, [k]: e.target.value || null } as AgencySettings);
  const links: [string, string | null][] = [
    ["Sitio web", normalizeUrl(a.website)], ["Portafolio", normalizeUrl(a.portfolio_url)], ["WhatsApp", whatsappUrl(a.whatsapp, a.whatsapp_message)],
    ["Correo", a.email ? `mailto:${a.email}` : null], ...SOCIAL.map(([k, l, kind]) => [l, socialUrl(kind, a[k] as string | null)] as [string, string | null]),
  ];

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Configuración" title="Identidad corporativa" actions={<><SaveIndicator state={state} /><Link href="/settings/team"><Button><Users className="h-3.5 w-3.5" />Equipo y accesos</Button></Link></>}>
        Esta información alimenta la plataforma, el portal de clientes y los nuevos PDFs. Deja vacío lo que aún no exista.
      </PageHeader>
      <div className="grid gap-12 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-6">
          <div><p className="label">Logo principal</p><ImageSlot prefix="agency/brand" path={a.logo_path} onChange={(p) => setA({ ...a, logo_path: p })} fit="contain" aspect="aspect-[3/2]" label="Subir logo (PNG/SVG)" accept="image/*" /></div>
          <div>
            <p className="label">Variantes del logo</p>
            <div className="grid grid-cols-2 gap-2">
              {a.logo_variants.map((v, i) => (
                <div key={i}>
                  <ImageSlot prefix="agency/brand" path={v.path} fit="contain" aspect="aspect-[3/2]" onChange={(p) => setA({ ...a, logo_variants: p ? a.logo_variants.map((x, j) => (j === i ? { ...x, path: p } : x)) : a.logo_variants.filter((_, j) => j !== i) })} />
                  <input value={v.label} onChange={(e) => setA({ ...a, logo_variants: a.logo_variants.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} placeholder="Nombre (ej. blanco)" className="mt-1 w-full bg-transparent text-center text-[11px] outline-none" />
                </div>
              ))}
              <DropZone prefix="agency/brand" accept="image/*" className="aspect-[3/2] py-0" onUploaded={(r) => setA({ ...a, logo_variants: [...a.logo_variants, ...r.map((x) => ({ label: "", path: x.path }))] })}><Plus className="h-4 w-4" /></DropZone>
            </div>
          </div>
          <div>
            <p className="label">Enlaces activos</p>
            <ul className="space-y-1.5 text-sm">
              {links.map(([l, href]) => (
                <li key={l} className="flex items-center justify-between">
                  <span className={href ? "" : "text-carbon/35"}>{l}</span>
                  {href ? <a href={href} target="_blank" rel="noreferrer" className="text-rosa"><ExternalLink className="h-3.5 w-3.5" /></a> : <span className="text-[11px] text-carbon/30">sin configurar</span>}
                </li>
              ))}
            </ul>
          </div>
        </aside>
        <div className="space-y-10">
          <section className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre comercial"><Input value={a.trade_name} onChange={(e) => setA({ ...a, trade_name: e.target.value })} /></Field>
            <Field label="Sitio web"><Input value={a.website ?? ""} onChange={set("website")} placeholder="https://" /></Field>
            <Field label="Descripción" className="sm:col-span-2"><Textarea value={a.description ?? ""} onChange={set("description")} /></Field>
            <Field label="Servicios" className="sm:col-span-2"><Textarea value={a.services ?? ""} onChange={set("services")} placeholder="Uno por línea" /></Field>
            <Field label="Portafolio (URL)"><Input value={a.portfolio_url ?? ""} onChange={set("portfolio_url")} /></Field>
          </section>
          <section>
            <h2 className="display mb-4 text-xl text-navy">Redes sociales</h2>
            <div className="grid gap-4 sm:grid-cols-2">{SOCIAL.map(([k, l]) => <Field key={k} label={l}><Input value={(a[k] as string) ?? ""} onChange={set(k)} placeholder="@usuario o URL" /></Field>)}</div>
          </section>
          <section>
            <h2 className="display mb-4 text-xl text-navy">Contacto</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Correo electrónico"><Input type="email" value={a.email ?? ""} onChange={set("email")} /></Field>
              <Field label="Teléfono"><Input value={a.phone ?? ""} onChange={set("phone")} /></Field>
              <Field label="WhatsApp Business" hint="Con lada internacional, solo números"><Input value={a.whatsapp ?? ""} onChange={set("whatsapp")} /></Field>
              <Field label="Horario"><Input value={a.hours ?? ""} onChange={set("hours")} /></Field>
              <Field label="Mensaje predeterminado de WhatsApp" className="sm:col-span-2"><Input value={a.whatsapp_message ?? ""} onChange={set("whatsapp_message")} /></Field>
              <Field label="Dirección" className="sm:col-span-2"><Input value={a.address ?? ""} onChange={set("address")} /></Field>
              <Field label="Información de contacto adicional" className="sm:col-span-2"><Textarea value={a.contact_info ?? ""} onChange={set("contact_info")} className="min-h-[60px]" /></Field>
            </div>
            <div className="mt-3 flex gap-2">
              {whatsappUrl(a.whatsapp, a.whatsapp_message) && <a href={whatsappUrl(a.whatsapp, a.whatsapp_message)!} target="_blank" rel="noreferrer"><Button size="sm"><MessageCircle className="h-3.5 w-3.5" />Probar WhatsApp</Button></a>}
              {a.email && <a href={`mailto:${a.email}`}><Button size="sm"><Mail className="h-3.5 w-3.5" />Probar correo</Button></a>}
            </div>
          </section>
          <section>
            <h2 className="display mb-4 text-xl text-navy">Enlaces comerciales</h2>
            <div className="space-y-2">
              {a.business_links.map((l, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={l.label} placeholder="Etiqueta" onChange={(e) => setA({ ...a, business_links: a.business_links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} className="w-48" />
                  <Input value={l.url} placeholder="https://" onChange={(e) => setA({ ...a, business_links: a.business_links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} />
                  <button onClick={() => setA({ ...a, business_links: a.business_links.filter((_, j) => j !== i) })} className="text-carbon/30 hover:text-rosa"><X className="h-4 w-4" /></button>
                </div>
              ))}
              <Button size="sm" variant="ghost" onClick={() => setA({ ...a, business_links: [...a.business_links, { label: "", url: "" }] })}><Plus className="h-3.5 w-3.5" />Enlace</Button>
            </div>
          </section>
          <section>
            <h2 className="display mb-4 text-xl text-navy">Portal del cliente</h2>
            <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
              <Field label="Fecha límite para cambios" hint="Día de cada mes"><Input type="number" min={1} max={31} value={a.change_deadline_day ?? 25} onChange={(e) => setA({ ...a, change_deadline_day: Math.min(31, Math.max(1, Number(e.target.value) || 25)) })} /></Field>
              <Field label="Frase de cierre del recordatorio" hint="Aparece después del paquete y la fecha límite"><Input value={a.portal_package_message ?? ""} onChange={(e) => setA({ ...a, portal_package_message: e.target.value })} placeholder="¡Hagámoslo distinto!" /></Field>
            </div>
          </section>
          <GoogleDriveSection />
          <section>
            <h2 className="display mb-4 text-xl text-navy">Documentos PDF</h2>
            <Field label="Texto del pie de página" hint="Aparece en cada página de los entregables con branding ECCOLA"><Input value={a.pdf_footer ?? ""} onChange={set("pdf_footer")} /></Field>
          </section>
        </div>
      </div>
    </div>
  );
}

function GoogleDriveSection() {
  const [st, setSt] = useState<{ configured: boolean; connected: boolean; email?: string | null } | null>(null);
  const load = () => fetch("/api/google/status").then((r) => r.json()).then(setSt).catch(() => setSt(null));
  useEffect(() => {
    load();
    const g = new URLSearchParams(window.location.search).get("google");
    const msg: Record<string, [string, boolean]> = {
      ok: ["Google Drive conectado", true], cancelled: ["Conexión cancelada", false], error: ["No se pudo conectar con Google. Intenta de nuevo.", false],
      missing: ["Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en Vercel", false], forbidden: ["Solo administración puede conectar Google", false],
    };
    if (g && msg[g]) (msg[g][1] ? toast.success : toast.error)(msg[g][0]);
  }, []);
  return (
    <section>
      <h2 className="display mb-4 text-xl text-navy">Google Drive</h2>
      <div className="flex flex-wrap items-center gap-4 rounded-[var(--radius-xl)] border border-line bg-white/50 p-5">
        <FileSpreadsheet className="h-6 w-6 text-navy" />
        <div className="min-w-0 flex-1 text-sm">
          {!st ? "Revisando…" : !st.configured ? <span className="text-carbon/60">Pendiente de configurar: agrega GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en Vercel.</span>
            : st.connected ? <>Conectado{st.email ? <> como <b>{st.email}</b></> : null}. Las parrillas se crean como Google Sheets en tu Drive.</>
            : <span className="text-carbon/60">Conecta una cuenta de Google para crear parrillas directo en Google Sheets.</span>}
        </div>
        {st?.configured && (st.connected
          ? <Button size="sm" variant="ghost" onClick={async () => { await fetch("/api/google/disconnect", { method: "POST" }); toast.success("Google Drive desconectado"); load(); }}>Desconectar</Button>
          : <a href="/api/google/connect"><Button size="sm" variant="primary">Conectar Google Drive</Button></a>)}
      </div>
    </section>
  );
}
