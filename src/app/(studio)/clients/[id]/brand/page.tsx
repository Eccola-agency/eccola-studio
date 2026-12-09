"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { FileText, Plus, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useAutosave, useData } from "@/lib/hooks";
import { Button, Field, Input, PageHeader, PageLoader, SaveIndicator, Textarea } from "@/components/ui";
import { DropZone, ImageSlot } from "@/components/ui/upload";
import { useSignedUrls, downloadUrl } from "@/lib/storage";
import type { Asset, ClientBrand } from "@/lib/types";

const TEXT_FIELDS: [keyof ClientBrand, string, string][] = [
  ["personality", "Personalidad de marca", "Cercana, experta, divertida…"],
  ["tone", "Tono de comunicación", "Cómo habla la marca"],
  ["words_use", "Palabras que utiliza", ""],
  ["words_avoid", "Palabras que evita", ""],
  ["audience", "Público objetivo", ""],
  ["buyer_persona", "Buyer persona", ""],
  ["products", "Productos o servicios principales", ""],
  ["differentiators", "Diferenciadores", ""],
  ["business_goals", "Objetivos comerciales", ""],
  ["social_goals", "Objetivos de redes sociales", ""],
  ["photo_style", "Estilo fotográfico", "Luz, encuadres, color, props…"],
  ["visual_references", "Referencias visuales", "Cuentas, enlaces o descripciones"],
];

export default function BrandPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const prefix = `clients/${id}/brand`;
  const { data, loading, reload } = useData(async () => {
    const sb = supabaseBrowser();
    const [b, a] = await Promise.all([
      sb.from("client_brand").select("*").eq("client_id", id).single(),
      sb.from("assets").select("*").eq("client_id", id).in("category", ["foto", "moodboard", "referencia"]).order("created_at", { ascending: false }).limit(24),
    ]);
    return { brand: must(b) as ClientBrand, photos: (a.data ?? []) as Asset[] };
  }, [id]);
  const [b, setB] = useState<ClientBrand | null>(null);
  useEffect(() => { if (data) setB(data.brand); }, [data]);
  const state = useAutosave(b, async (v) => {
    if (!v) return;
    const { client_id: _c, ...rest } = v; void _c;
    must(await supabaseBrowser().from("client_brand").update(rest).eq("client_id", id).select("client_id").single());
  }, 700);
  const photoUrls = useSignedUrls((data?.photos ?? []).map((p) => p.storage_path));

  if (loading || !b) return <PageLoader />;
  const up = (patch: Partial<ClientBrand>) => setB({ ...b, ...patch });

  async function addPhotos(r: { path: string; file: File }[], category: string) {
    const rows = r.map(({ path, file }) => ({ client_id: id, name: file.name, category, storage_path: path, mime_type: file.type, size_bytes: file.size, client_visible: true }));
    const { error } = await supabaseBrowser().from("assets").insert(rows);
    if (!error) reload();
  }

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Identidad de marca" title="Brand book" actions={<SaveIndicator state={state} />}>
        Todo lo que el equipo necesita para crear contenido coherente. Se guarda automáticamente.
      </PageHeader>

      <div className="grid gap-12 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-8">
          <div>
            <p className="label">Logo principal</p>
            <ImageSlot prefix={prefix} path={b.logo_path} onChange={(p) => up({ logo_path: p })} fit="contain" label="Subir logo" />
          </div>
          <div>
            <p className="label">Variantes del logo</p>
            <div className="grid grid-cols-3 gap-2">
              {b.logo_variants.map((v, i) => (
                <div key={v.path + i}>
                  <ImageSlot prefix={prefix} path={v.path} fit="contain" onChange={(p) => up({ logo_variants: p ? b.logo_variants.map((x, j) => j === i ? { ...x, path: p } : x) : b.logo_variants.filter((_, j) => j !== i) })} />
                  <input value={v.label} onChange={(e) => up({ logo_variants: b.logo_variants.map((x, j) => j === i ? { ...x, label: e.target.value } : x) })} placeholder="Nombre" className="mt-1 w-full bg-transparent text-center text-[11px] text-carbon/60 outline-none" />
                </div>
              ))}
              <DropZone prefix={prefix} accept="image/*,.svg" className="aspect-square py-0" onUploaded={(r) => up({ logo_variants: [...b.logo_variants, ...r.map((x) => ({ label: "", path: x.path }))] })}>
                <Plus className="h-4 w-4" />
              </DropZone>
            </div>
          </div>
          <div>
            <p className="label">Paleta de colores</p>
            <div className="space-y-2">
              {b.colors.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="color" value={c.hex} onChange={(e) => up({ colors: b.colors.map((x, j) => j === i ? { ...x, hex: e.target.value } : x) })} className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-line" />
                  <Input value={c.name} placeholder="Nombre" onChange={(e) => up({ colors: b.colors.map((x, j) => j === i ? { ...x, name: e.target.value } : x) })} />
                  <Input value={c.hex} className="w-28 font-mono text-xs" onChange={(e) => up({ colors: b.colors.map((x, j) => j === i ? { ...x, hex: e.target.value } : x) })} />
                  <button onClick={() => up({ colors: b.colors.filter((_, j) => j !== i) })} className="text-carbon/30 hover:text-rosa"><X className="h-4 w-4" /></button>
                </div>
              ))}
              <Button size="sm" variant="ghost" onClick={() => up({ colors: [...b.colors, { name: "", hex: "#152C44" }] })}><Plus className="h-3.5 w-3.5" />Color</Button>
            </div>
          </div>
          <div>
            <p className="label">Tipografías</p>
            <div className="space-y-2">
              {b.fonts.map((f, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input value={f.name} placeholder="Familia" onChange={(e) => up({ fonts: b.fonts.map((x, j) => j === i ? { ...x, name: e.target.value } : x) })} />
                  <Input value={f.usage} placeholder="Uso" onChange={(e) => up({ fonts: b.fonts.map((x, j) => j === i ? { ...x, usage: e.target.value } : x) })} />
                  <button onClick={() => up({ fonts: b.fonts.filter((_, j) => j !== i) })} className="text-carbon/30 hover:text-rosa"><X className="h-4 w-4" /></button>
                </div>
              ))}
              <Button size="sm" variant="ghost" onClick={() => up({ fonts: [...b.fonts, { name: "", usage: "" }] })}><Plus className="h-3.5 w-3.5" />Tipografía</Button>
            </div>
          </div>
          <div>
            <p className="label">Manual de identidad</p>
            {b.manual_path ? (
              <div className="flex items-center gap-2 rounded-lg border border-line bg-white/60 px-3 py-2 text-sm">
                <FileText className="h-4 w-4 text-navy" />
                <button className="link truncate" onClick={async () => window.open(await downloadUrl(b.manual_path!), "_blank")}>{b.manual_path.split("/").pop()}</button>
                <button onClick={() => up({ manual_path: null })} className="ml-auto text-carbon/30 hover:text-rosa"><X className="h-4 w-4" /></button>
              </div>
            ) : <DropZone prefix={prefix} accept=".pdf,image/*" onUploaded={(r) => up({ manual_path: r[0]!.path })}>Subir manual (PDF)</DropZone>}
          </div>
        </aside>

        <div className="space-y-10">
          <div className="grid gap-5 sm:grid-cols-2">
            {TEXT_FIELDS.map(([k, label, ph]) => (
              <Field key={k} label={label}><Textarea value={(b[k] as string) ?? ""} placeholder={ph} onChange={(e) => up({ [k]: e.target.value } as Partial<ClientBrand>)} /></Field>
            ))}
          </div>
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="display text-xl text-navy">Fotografías y moodboard</h2>
              <Link href={`/clients/${id}/library`} className="text-xs text-carbon/50 hover:text-rosa">Biblioteca completa →</Link>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {data!.photos.map((p) => (
                <div key={p.id} className="aspect-square overflow-hidden rounded-lg bg-crema-deep">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {photoUrls[p.storage_path] && <img src={photoUrls[p.storage_path]} alt={p.name} className="h-full w-full object-cover" />}
                </div>
              ))}
              <DropZone prefix={`clients/${id}/library`} accept="image/*" multiple className="aspect-square py-0" onUploaded={(r) => addPhotos(r, "moodboard")}><Plus className="h-4 w-4" /></DropZone>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
