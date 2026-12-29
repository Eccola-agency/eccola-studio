"use client";
import Link from "next/link";
import { use, useMemo, useState } from "react";
import { toast } from "sonner";
import { Eye, ExternalLink, Plus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Button, Field, Input, Modal, PageHeader, PageLoader, Select, StatusBadge, Toggle, Empty } from "@/components/ui";
import { ImageSlot } from "@/components/ui/upload";
import { InstagramGrid, computeReorder, type GridPost } from "@/components/posts/InstagramGrid";
import { QuickPostModal } from "@/components/posts/QuickCreate";
import { FORMATS } from "@/lib/constants";
import { useSignedUrl } from "@/lib/storage";
import { stripHtml } from "@/lib/utils";
import type { Client, ClientBrand, Post } from "@/lib/types";
import { feedSort } from "@/lib/feed";

export default function GridPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [clean, setClean] = useState(false);
  const swap = true; // el feed sigue a las fechas: reordenar reasigna fechas
  const [range, setRange] = useState("6");
  const [open, setOpen] = useState<GridPost | null>(null);
  const [newPost, setNewPost] = useState(false);

  const { data, setData, loading, reload } = useData(async () => {
    const sb = supabaseBrowser();
    const since = new Date(); since.setMonth(since.getMonth() - Number(range));
    const q = sb.from("posts").select("*").eq("client_id", id).eq("platform", "instagram").in("format", ["post", "carousel", "reel"]).neq("status", "archived")
      .or(`scheduled_date.gte.${since.toISOString().slice(0, 10)},scheduled_date.is.null`)
      .order("scheduled_date", { ascending: false, nullsFirst: true }).limit(240);
    const [posts, client, brand] = await Promise.all([q, sb.from("clients").select("trade_name").eq("id", id).single(), sb.from("client_brand").select("logo_path").eq("client_id", id).single()]);
    return { posts: feedSort(must(posts) as Post[]), client: client.data as Pick<Client, "trade_name">, logo: (brand.data as Pick<ClientBrand, "logo_path">)?.logo_path };
  }, [id, range]);
  const logoUrl = useSignedUrl(data?.logo);
  const stats = useMemo(() => {
    const p = data?.posts ?? [];
    return { total: p.length, pending: p.filter((x) => !x.cover_path && !(x.format === "carousel" && x.slides.some((s) => s.image_path))).length };
  }, [data]);

  async function reorder(ordered: GridPost[]) {
    if (!data) return;
    const updates = computeReorder(ordered, swap);
    const map = new Map(updates.map((u) => [u.id, u]));
    const prev = data.posts;
    setData({ ...data, posts: feedSort(ordered.map((p) => ({ ...(p as Post), ...map.get(p.id)! }))) });
    const sb = supabaseBrowser();
    const changed = updates.filter((u) => { const o = prev.find((p) => p.id === u.id)!; return o.grid_position !== u.grid_position || o.scheduled_date !== u.scheduled_date; });
    const res = await Promise.all(changed.map((u) => sb.from("posts").update({ grid_position: u.grid_position, scheduled_date: u.scheduled_date }).eq("id", u.id)));
    const err = res.find((r: { error: { message: string } | null }) => r.error);
    if (err?.error) { toast.error(err.error.message); setData({ ...data, posts: prev }); }
    else if (swap && changed.some((u) => prev.find((p) => p.id === u.id)!.scheduled_date !== u.scheduled_date)) toast.success("Orden y fechas actualizados en la parrilla");
  }

  async function setCover(p: GridPost, path: string | null) {
    const { data: row, error } = await supabaseBrowser().from("posts").update({ cover_path: path }).eq("id", p.id).select("*").single();
    if (error) return toast.error(error.message);
    setData((d) => d && ({ ...d, posts: d.posts.map((x) => (x.id === p.id ? (row as Post) : x)) }));
    if (open?.id === p.id) setOpen(row as Post);
    if ((p.status === "approved" || p.status === "scheduled") && (row as Post).status === "internal_review") toast.warning("El diseño cambió tras la aprobación: requiere nueva aprobación");
  }

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Instagram" title="Grid del feed" actions={<>
        <Toggle checked={clean} onChange={setClean} label="Vista cliente" />
        <Button variant="primary" onClick={() => setNewPost(true)}><Plus className="h-3.5 w-3.5" />Publicación</Button>
      </>}>
        Arrastra para reordenar. Suelta una imagen sobre cualquier pieza para asignarle el diseño.
      </PageHeader>

      {loading || !data ? <PageLoader /> : (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,480px)_1fr]">
          <div className={clean ? "rounded-2xl border border-line bg-white p-4 shadow-soft" : ""}>
            {clean && (
              <div className="mb-4 flex items-center gap-3 px-1">
                <div className="h-14 w-14 overflow-hidden rounded-full border border-line bg-crema">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {logoUrl && <img src={logoUrl} alt="" className="h-full w-full object-contain p-1" />}
                </div>
                <div><p className="text-sm font-semibold">{data.client.trade_name.toLowerCase().replace(/\s+/g, "")}</p><p className="text-xs text-carbon/45">{stats.total} publicaciones</p></div>
              </div>
            )}
            {data.posts.length === 0 ? <Empty title="Sin publicaciones de Instagram" action={<Button variant="primary" onClick={() => setNewPost(true)}>Crear publicación</Button>}>Solo aparecen posts, carruseles y reels con plataforma Instagram.</Empty> : (
              <InstagramGrid posts={data.posts} editable={!clean} clean={clean} onOpen={(p) => !clean && setOpen(p)} onReorder={reorder} onCoverUploaded={(p, path) => setCover(p, path)} />
            )}
          </div>
          {!clean && (
            <aside className="space-y-6 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-line bg-white/50 p-4"><p className="display text-3xl text-navy">{stats.total}</p><p className="text-xs text-carbon/50">en el grid</p></div>
                <div className="rounded-xl border border-line bg-white/50 p-4"><p className="display text-3xl text-rosa">{stats.pending}</p><p className="text-xs text-carbon/50">pendientes de diseño</p></div>
              </div>
              <Field label="Mostrar historial">
                <Select value={range} onChange={(e) => setRange(e.target.value)}>
                  <option value="1">Último mes</option><option value="3">Últimos 3 meses</option><option value="6">Últimos 6 meses</option><option value="12">Último año</option><option value="60">Todo</option>
                </Select>
              </Field>
              <p className="text-xs leading-relaxed text-carbon/50">El grid sigue las fechas de publicación, como Instagram: arriba a la izquierda va la más reciente. Si arrastras una pieza a otro lugar, las fechas se reacomodan para respetar ese orden (las ya publicadas no se mueven). Las piezas sin fecha aparecen al inicio.</p>
            </aside>
          )}
        </div>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ""} size="md"
        footer={open && <Link href={`/clients/${id}/posts/${open.id}`}><Button variant="primary"><ExternalLink className="h-3.5 w-3.5" />Abrir ficha completa</Button></Link>}>
        {open && <QuickTileEditor post={open as Post} onCover={(p) => setCover(open, p)} onSaved={(row) => { setData((d) => d && ({ ...d, posts: d.posts.map((x) => (x.id === row.id ? row : x)) })); setOpen(row); }} />}
      </Modal>
      <QuickPostModal open={newPost} onClose={() => setNewPost(false)} clientId={id} onCreated={() => reload()} />
      {clean && <p className="mt-6 flex items-center gap-1.5 text-xs text-carbon/40"><Eye className="h-3.5 w-3.5" />Así lo verá el cliente en su portal.</p>}
    </div>
  );
}

function QuickTileEditor({ post, onCover, onSaved }: { post: Post; onCover: (p: string | null) => void; onSaved: (p: Post) => void }) {
  const [title, setTitle] = useState(post.title);
  const [date, setDate] = useState(post.scheduled_date ?? "");
  const [color, setColor] = useState(post.placeholder_color ?? "#F2EBE1");
  const [saving, setSaving] = useState(false);
  return (
    <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
      <ImageSlot prefix={`clients/${post.client_id}/posts/${post.id}`} path={post.cover_path} onChange={onCover} aspect="aspect-[4/5]" label="Subir diseño" accept="image/*,video/*" />
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-carbon/50"><StatusBadge status={post.status} />{FORMATS[post.format]}</div>
        <Field label="Título"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Color temporal"><input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-full cursor-pointer rounded-lg border border-line" /></Field>
        </div>
        {post.copy_out && <p className="line-clamp-4 whitespace-pre-line text-xs text-carbon/55">{stripHtml(post.copy_out)}</p>}
        <Button size="sm" loading={saving} onClick={async () => {
          setSaving(true);
          const { data, error } = await supabaseBrowser().from("posts").update({ title, scheduled_date: date || null, placeholder_color: color }).eq("id", post.id).select("*").single();
          setSaving(false);
          if (error) return toast.error(error.message);
          toast.success("Guardado"); onSaved(data as Post);
        }}>Guardar cambios</Button>
      </div>
    </div>
  );
}
