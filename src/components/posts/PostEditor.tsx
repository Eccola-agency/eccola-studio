"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft, CalendarCheck, CheckCircle2, ClipboardCopy, Copy, Download, FileDown, ListPlus, MoreHorizontal, Send, Trash2, Upload, Radio,
} from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useAutosave, useData, useSession } from "@/lib/hooks";
import { Button, Field, Input, Modal, PageLoader, SaveIndicator, Select, StatusBadge, Tabs, Textarea, useConfirm } from "@/components/ui";
import { ImageSlot } from "@/components/ui/upload";
import { RichText } from "@/components/ui/RichText";
import { PostPreview } from "./Preview";
import { Comments } from "./Comments";
import { VersionHistory } from "./History";
import { CarouselGallery, ReelMedia, ScenesEditor, SlidesEditor } from "./FormatEditors";
import { reviewPost, updatePost } from "@/lib/content";
import { FORMATS, PLATFORMS, POST_STATUS, POST_STATUS_ORDER } from "@/lib/constants";
import { useSignedUrl, downloadUrl } from "@/lib/storage";
import { cn, errMsg, fmtDate } from "@/lib/utils";
import { fullCaption, splitCaption } from "@/lib/caption";
import type { Client, ClientBrand, ContentMonth, Post, PostStatus, PostVersion, Profile, Project } from "@/lib/types";

// Campos editables (el estado y los campos de aprobación los gestiona el servidor)
const EDITABLE = [
  "title", "scheduled_date", "scheduled_time", "platform", "format", "pillar", "objective", "concept", "hook", "copy_in", "copy_out",
  "cta", "hashtags", "visual_references", "script", "production_notes", "design_notes", "music_reference", "slides", "scenes",
  "cover_path", "final_path", "placeholder_color", "owner_id", "project_id", "number",
] as const;
type Editable = Pick<Post, (typeof EDITABLE)[number]>;
const pick = (p: Post): Editable => Object.fromEntries(EDITABLE.map((k) => [k, p[k]])) as Editable;

export function PostEditor({ clientId, postId }: { clientId: string; postId: string }) {
  const router = useRouter();
  const { profile } = useSession();
  const { confirm, node } = useConfirm();
  const [tab, setTab] = useState<"content" | "production">("content");
  const [side, setSide] = useState<"preview" | "comments" | "history">("preview");
  const [reviewModal, setReviewModal] = useState(false);
  const [taskModal, setTaskModal] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);

  const { data, loading, error } = useData(async () => {
    const sb = supabaseBrowser();
    const post = must(await sb.from("posts").select("*").eq("id", postId).single()) as Post;
    const [client, brand, month, team, projects] = await Promise.all([
      sb.from("clients").select("*").eq("id", clientId).single(),
      sb.from("client_brand").select("logo_path").eq("client_id", clientId).single(),
      post.month_id ? sb.from("content_months").select("*").eq("id", post.month_id).single() : Promise.resolve({ data: null }),
      sb.from("profiles").select("*").in("role", ["admin", "collaborator"]).eq("is_active", true),
      sb.from("projects").select("id,name").eq("client_id", clientId).order("name"),
    ]);
    return {
      post, client: client.data as Client, logo: (brand.data as Pick<ClientBrand, "logo_path"> | null)?.logo_path ?? null,
      month: month.data as ContentMonth | null, team: (team.data ?? []) as Profile[], projects: (projects.data ?? []) as Pick<Project, "id" | "name">[],
    };
  }, [postId]);

  const [post, setPost] = useState<Post | null>(null);
  const [edit, setEdit] = useState<Editable | null>(null);
  useEffect(() => { if (data) { setPost(data.post); setEdit(pick(data.post)); } }, [data]);
  const logoUrl = useSignedUrl(data?.logo);
  const prevStatus = useRef<PostStatus | null>(null);

  const saveState = useAutosave(edit, async (v) => {
    if (!v || !post) return;
    if (!v.title?.trim()) throw new Error("El título interno no puede quedar vacío");
    prevStatus.current = post.status;
    const saved = await updatePost(post.id, { ...v, scheduled_time: v.scheduled_time || null, scheduled_date: v.scheduled_date || null } as Partial<Post>);
    setPost(saved);
    if ((prevStatus.current === "approved" || prevStatus.current === "scheduled") && saved.status === "internal_review")
      toast.warning("Cambiaste contenido aprobado: regresó a revisión interna y requiere nueva aprobación.");
    if (prevStatus.current === "pending_client" && saved.status === "internal_review")
      toast.warning("Se modificó mientras el cliente revisaba: vuelve a enviarlo a aprobación.");
  }, 1000);

  const pillars = useMemo(() => data?.month?.pillars ?? [], [data]);
  if (error) return <p className="text-sm text-rosa">{error}</p>;
  if (loading || !post || !edit || !data) return <PageLoader />;

  const set = <K extends keyof Editable>(k: K, v: Editable[K]) => setEdit({ ...edit, [k]: v });
  const prefix = `clients/${clientId}/posts/${postId}`;

  async function setStatus(s: PostStatus, extra: Partial<Post> = {}) {
    try {
      if (saveState === "saving") await new Promise((r) => setTimeout(r, 1100));
      const saved = await updatePost(post!.id, { status: s, ...extra });
      setPost(saved);
      setHistoryKey((k) => k + 1);
      toast.success(s === "pending_client" ? `Enviado al cliente (versión ${saved.current_version})` : `Estado: ${POST_STATUS[s].label}`);
    } catch (e) { toast.error(errMsg(e)); }
  }

  async function duplicate() {
    const { data: row, error } = await supabaseBrowser().from("posts").insert({ ...edit, client_id: clientId, month_id: post!.month_id, title: `${edit!.title} (copia)`, status: "idea" }).select("id").single();
    if (error) return toast.error(error.message);
    toast.success("Duplicada");
    router.push(`/clients/${clientId}/posts/${(row as { id: string }).id}`);
  }

  async function remove() {
    if (!(await confirm("¿Eliminar esta publicación?", "Se eliminarán sus versiones, comentarios y aprobaciones."))) return;
    const { error } = await supabaseBrowser().from("posts").delete().eq("id", post!.id);
    if (error) return toast.error(error.message);
    toast.success("Eliminada");
    router.replace(`/clients/${clientId}/content`);
  }

  const caption = fullCaption(edit);
  const isAfterApproval = post.status === "approved" || post.status === "scheduled" || post.status === "published";

  return (
    <div className="animate-in">
      {/* Encabezado */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href={post.month_id && data.month ? `/clients/${clientId}/content?y=${data.month.year}&m=${data.month.month}` : `/clients/${clientId}/content`} className="rounded-lg p-1.5 text-carbon/40 hover:bg-carbon/5 hover:text-navy"><ArrowLeft className="h-4 w-4" /></Link>
        <span className="text-xs text-carbon/40">#{edit.number ?? "—"} · {data.client.trade_name}</span>
        <StatusBadge status={post.status} />
        {post.current_version > 0 && <span className="text-[11px] text-carbon/40">v{post.current_version}{post.approved_version ? ` · aprobada v${post.approved_version}` : ""}</span>}
        {post.publish_mode === "manual" && (post.status === "scheduled" || post.status === "published") && <span className="rounded bg-carbon/5 px-1.5 py-0.5 text-[10px] text-carbon/55">Gestión manual</span>}
        {post.publish_mode === "api" && <span className="flex items-center gap-1 rounded bg-navy px-1.5 py-0.5 text-[10px] text-crema"><Radio className="h-2.5 w-2.5" />Enviado por API</span>}
        <span className="ml-auto"><SaveIndicator state={saveState} /></span>
      </div>

      <input value={edit.title} onChange={(e) => set("title", e.target.value)}
        className="display mb-6 w-full bg-transparent text-[2rem] leading-tight text-navy outline-none placeholder:text-carbon/20" placeholder="Título interno" />

      {/* Flujo de trabajo */}
      <div className="mb-8 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white/50 p-2">
        <Select value={post.status} onChange={(e) => {
          const s = e.target.value as PostStatus;
          if (s === "approved") return setReviewModal(true);
          setStatus(s, s === "scheduled" ? { publish_mode: "manual" } : {});
        }} className="h-8 w-auto text-xs">
          {POST_STATUS_ORDER.map((s) => <option key={s} value={s}>{POST_STATUS[s].label}</option>)}
        </Select>
        {["idea", "in_progress", "in_design", "internal_review", "changes_requested"].includes(post.status) && (
          <Button size="sm" variant="accent" onClick={() => setStatus("pending_client")}><Send className="h-3.5 w-3.5" />Enviar a aprobación</Button>
        )}
        {(post.status === "pending_client" || post.status === "changes_requested") && (
          <Button size="sm" onClick={() => setReviewModal(true)}><CheckCircle2 className="h-3.5 w-3.5" />Registrar aprobación</Button>
        )}
        {post.status === "approved" && <Button size="sm" variant="primary" onClick={() => setStatus("scheduled", { publish_mode: "manual" })}><CalendarCheck className="h-3.5 w-3.5" />Marcar programado (manual)</Button>}
        {(post.status === "approved" || post.status === "scheduled") && <Button size="sm" onClick={() => setStatus("published", { publish_mode: post.publish_mode === "api" ? "api" : "manual" })}><Upload className="h-3.5 w-3.5" />Marcar publicado</Button>}
        <div className="ml-auto flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={async () => { await navigator.clipboard.writeText(caption); toast.success("Caption copiado"); }}><ClipboardCopy className="h-3.5 w-3.5" />Caption</Button>
          <Menu items={[
            { label: "Crear tarea relacionada", icon: ListPlus, onClick: () => setTaskModal(true) },
            { label: "Exportar ficha (PDF)", icon: FileDown, onClick: () => window.open(`/api/pdf/post/${post.id}`, "_blank") },
            ...(edit.final_path ? [{ label: "Descargar archivo final", icon: Download, onClick: async () => window.open(await downloadUrl(edit.final_path!), "_blank") }] : []),
            ...(edit.cover_path ? [{ label: "Descargar diseño", icon: Download, onClick: async () => window.open(await downloadUrl(edit.cover_path!), "_blank") }] : []),
            { label: "Duplicar", icon: Copy, onClick: duplicate },
            { label: "Eliminar", icon: Trash2, onClick: remove, danger: true },
          ]} />
        </div>
      </div>
      {isAfterApproval && <p className="-mt-5 mb-6 text-xs text-carbon/50">Aprobada el {fmtDate(post.approved_at, "d MMM yyyy, HH:mm")}. Editar textos, diseño o archivos la regresará a revisión.</p>}

      <div className="grid gap-10 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          {/* Planeación */}
          <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Fecha"><Input type="date" value={edit.scheduled_date ?? ""} onChange={(e) => set("scheduled_date", e.target.value || null)} /></Field>
            <Field label="Hora"><Input type="time" value={edit.scheduled_time?.slice(0, 5) ?? ""} onChange={(e) => set("scheduled_time", e.target.value || null)} /></Field>
            <Field label="Plataforma"><Select value={edit.platform} onChange={(e) => set("platform", e.target.value)}>{Object.entries(PLATFORMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Formato"><Select value={edit.format} onChange={(e) => set("format", e.target.value as Post["format"])}>{Object.entries(FORMATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Pilar">
              {pillars.length ? (
                <Select value={edit.pillar ?? ""} onChange={(e) => set("pillar", e.target.value || null)}><option value="">—</option>{pillars.map((p) => <option key={p.name}>{p.name}</option>)}</Select>
              ) : <Input value={edit.pillar ?? ""} onChange={(e) => set("pillar", e.target.value)} placeholder="Define pilares en el mes" />}
            </Field>
            <Field label="Objetivo"><Input value={edit.objective ?? ""} onChange={(e) => set("objective", e.target.value)} placeholder="Alcance, ventas…" /></Field>
            <Field label="Responsable"><Select value={edit.owner_id ?? ""} onChange={(e) => set("owner_id", e.target.value || null)}><option value="">—</option>{data.team.map((t) => <option key={t.id} value={t.id}>{t.full_name ?? t.email}</option>)}</Select></Field>
            <Field label="Proyecto"><Select value={edit.project_id ?? ""} onChange={(e) => set("project_id", e.target.value || null)}><option value="">—</option>{data.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
          </div>

          <Tabs value={tab} onChange={setTab} className="mb-6" items={[{ value: "content", label: "Contenido" }, { value: "production", label: "Diseño y producción" }]} />

          {tab === "content" ? (
            <div className="space-y-6">
              <Field label="Concepto creativo" hint="Interno: no aparece en el entregable"><Textarea value={edit.concept ?? ""} onChange={(e) => set("concept", e.target.value)} placeholder="La idea detrás de la pieza" /></Field>
              <Field label="Copy in" hint="Interno: texto que va dentro del diseño o video"><Textarea value={edit.copy_in ?? ""} onChange={(e) => set("copy_in", e.target.value)} /></Field>
              <div>
                <span className="label">Copy out (caption completo)</span>
                <RichText value={edit.copy_out} onChange={(v) => set("copy_out", v)} placeholder={"Escríbelo todo junto:\nhook (primera línea), cuerpo, CTA y hashtags al final"} minimal />
                <p className="mt-1 text-right text-[11px] text-carbon/35">{fullCaption(edit).length} / 2200</p>
                <CaptionSplitPreview post={edit} />
              </div>
              {(edit.hook || edit.cta || edit.hashtags) && (
                <div className="rounded-lg border border-dashed border-line p-3">
                  <p className="mb-2 text-[11px] text-carbon/45">Campos de la versión anterior (se respetan en el entregable). Puedes pasarlos al copy out y borrarlos de aquí.</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Hook"><Input value={edit.hook ?? ""} onChange={(e) => set("hook", e.target.value)} /></Field>
                    <Field label="CTA"><Input value={edit.cta ?? ""} onChange={(e) => set("cta", e.target.value)} /></Field>
                    <Field label="Hashtags"><Input value={edit.hashtags ?? ""} onChange={(e) => set("hashtags", e.target.value)} /></Field>
                  </div>
                </div>
              )}

              {edit.format === "carousel" && (
                <section className="pt-2">
                  <h3 className="display mb-3 text-lg text-navy">Imágenes del carrusel</h3>
                  <CarouselGallery slides={edit.slides} onChange={(s) => set("slides", s)} prefix={prefix} />
                  <h3 className="display mb-3 mt-8 text-lg text-navy">Textos por diapositiva</h3>
                  <SlidesEditor slides={edit.slides} onChange={(s) => set("slides", s)} prefix={prefix} />
                </section>
              )}
              {(edit.format === "reel" || edit.format === "video" || edit.format === "story") && (
                <section className="space-y-5 pt-2">
                  <h3 className="display text-lg text-navy">Video y portada</h3>
                  <ReelMedia prefix={prefix} videoPath={edit.final_path} coverPath={edit.cover_path} onVideo={(p) => set("final_path", p)} onCover={(p) => set("cover_path", p)} />
                  <h3 className="display text-lg text-navy">Guion</h3>
                  <RichText value={edit.script} onChange={(v) => set("script", v)} placeholder="Guion completo, estructura o voz en off" />
                  <div>
                    <span className="label">Escenas</span>
                    <ScenesEditor scenes={edit.scenes} onChange={(s) => set("scenes", s)} />
                  </div>
                  <Field label="Música de referencia"><Input value={edit.music_reference ?? ""} onChange={(e) => set("music_reference", e.target.value)} placeholder="Canción, audio en tendencia o enlace" /></Field>
                </section>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {edit.format === "carousel" ? (
                <section>
                  <span className="label">Imágenes del carrusel</span>
                  <CarouselGallery slides={edit.slides} onChange={(s) => set("slides", s)} prefix={prefix} />
                </section>
              ) : edit.format === "post" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-line px-4 py-3 text-xs text-carbon/55">
                  ¿Esta pieza lleva varias imágenes o es video?
                  <span className="flex gap-2">
                    <Button size="sm" onClick={() => setEdit({ ...edit, format: "carousel", slides: edit.slides.length ? edit.slides : edit.cover_path ? [{ id: crypto.randomUUID(), text: "", image_path: edit.cover_path }] : [] })}>Convertir en carrusel</Button>
                    <Button size="sm" onClick={() => setEdit({ ...edit, format: "reel" })}>Convertir en reel</Button>
                  </span>
                </div>
              )}
              {(edit.format === "reel" || edit.format === "video" || edit.format === "story") && (
                <ReelMedia prefix={prefix} videoPath={edit.final_path} coverPath={edit.cover_path} onVideo={(p) => set("final_path", p)} onCover={(p) => set("cover_path", p)} />
              )}
              <div className={cn("grid gap-5 sm:grid-cols-2", (edit.format === "reel" || edit.format === "video" || edit.format === "story") && "hidden")}>
                <div>
                  <span className="label">{edit.format === "reel" || edit.format === "video" ? "Portada" : edit.format === "carousel" ? "Portada (opcional; si la dejas vacía se usa la primera diapositiva)" : "Diseño / imagen principal"}</span>
                  <ImageSlot prefix={prefix} path={edit.cover_path} onChange={(p) => set("cover_path", p)} aspect={edit.format === "reel" || edit.format === "story" ? "aspect-[9/16]" : "aspect-[4/5]"} label="Subir diseño" accept="image/*,video/*" />
                  <div className="mt-2 flex items-center gap-2 text-[11px] text-carbon/45">
                    Color temporal en el grid
                    <input type="color" value={edit.placeholder_color ?? "#F2EBE1"} onChange={(e) => set("placeholder_color", e.target.value)} className="h-5 w-7 cursor-pointer rounded border border-line" />
                  </div>
                </div>
                <div>
                  <span className="label">Archivo final</span>
                  <ImageSlot prefix={prefix} path={edit.final_path} onChange={(p) => set("final_path", p)} aspect="aspect-[4/5]" label="Subir video, PDF o arte final" accept="*/*" fit="contain" />
                </div>
              </div>
              <Field label="Referencias visuales"><Textarea value={edit.visual_references ?? ""} onChange={(e) => set("visual_references", e.target.value)} placeholder="Enlaces, cuentas, descripciones" /></Field>
              <div><span className="label">Instrucciones de diseño</span><RichText value={edit.design_notes} onChange={(v) => set("design_notes", v)} placeholder="Paleta, jerarquía, elementos obligatorios…" /></div>
              <div><span className="label">Instrucciones de producción</span><RichText value={edit.production_notes} onChange={(v) => set("production_notes", v)} placeholder="Locación, props, talento, equipo…" /></div>
            </div>
          )}
        </div>

        {/* Lateral */}
        <aside className="xl:sticky xl:top-20 xl:self-start">
          <Tabs value={side} onChange={setSide} className="mb-4" items={[{ value: "preview", label: "Vista previa" }, { value: "comments", label: "Comentarios" }, { value: "history", label: "Versiones" }]} />
          {side === "preview" && <PostPreview post={edit} clientName={data.client.trade_name} logoUrl={logoUrl} />}
          {side === "comments" && <Comments target={{ post_id: post.id }} allowInternal currentUserId={profile.id} version={post.current_version || undefined} />}
          {side === "history" && <VersionHistory postId={post.id} refreshKey={historyKey} onRestore={(v: PostVersion) => {
            setEdit({ ...edit, ...Object.fromEntries(Object.entries(v.snapshot).filter(([k]) => (EDITABLE as readonly string[]).includes(k))) } as Editable);
            toast.success(`Contenido de la versión ${v.version} restaurado`);
          }} />}
        </aside>
      </div>

      <ReviewModal open={reviewModal} onClose={() => setReviewModal(false)} postId={post.id} onDone={(p) => { setPost(p); setHistoryKey((k) => k + 1); }} />
      <TaskModal open={taskModal} onClose={() => setTaskModal(false)} clientId={clientId} postId={post.id} projectId={edit.project_id} team={data.team} postTitle={edit.title} />
      {node}
    </div>
  );
}

function Menu({ items }: { items: { label: string; icon: typeof Copy; onClick: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <Button size="icon" variant="ghost" onClick={() => setOpen(!open)} aria-label="Más acciones"><MoreHorizontal className="h-4 w-4" /></Button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-1 w-56 animate-in overflow-hidden rounded-xl border border-line bg-crema py-1 shadow-pop">
            {items.map((i) => (
              <button key={i.label} onClick={() => { setOpen(false); i.onClick(); }} className={cn("flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-white", i.danger ? "text-rosa" : "text-carbon")}>
                <i.icon className="h-3.5 w-3.5 opacity-60" />{i.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ReviewModal({ open, onClose, postId, onDone }: { open: boolean; onClose: () => void; postId: string; onDone: (p: Post) => void }) {
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);
  const run = async (d: "approved" | "changes_requested") => {
    setLoading(true);
    try { const p = await reviewPost(postId, d, comment); onDone(p); toast.success(d === "approved" ? "Aprobación registrada" : "Cambios registrados"); setComment(""); onClose(); }
    catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
  };
  return (
    <Modal open={open} onClose={onClose} size="sm" title="Registrar respuesta del cliente"
      footer={<><Button variant="ghost" onClick={() => run("changes_requested")} loading={loading}>Cambios solicitados</Button><Button variant="primary" onClick={() => run("approved")} loading={loading}>Registrar aprobación</Button></>}>
      <p className="mb-3 text-sm text-carbon/60">Úsalo cuando el cliente responde por otro canal (WhatsApp, correo, junta). Queda registrado con tu usuario, la fecha y la versión actual.</p>
      <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Detalle o evidencia (obligatorio si hay cambios)" />
    </Modal>
  );
}

function TaskModal({ open, onClose, clientId, postId, projectId, team, postTitle }: { open: boolean; onClose: () => void; clientId: string; postId: string; projectId: string | null; team: Profile[]; postTitle: string }) {
  const presets = ["Grabar reel", "Editar video", "Diseñar carrusel", "Diseñar post", "Revisar copy", "Enviar aprobación", "Programar contenido", "Sesión fotográfica"];
  const [f, setF] = useState({ title: "", owner_id: "", due_date: "", priority: "medium" });
  const [loading, setLoading] = useState(false);
  return (
    <Modal open={open} onClose={onClose} size="sm" title="Nueva tarea de esta publicación"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={loading} onClick={async () => {
        if (!f.title.trim()) return toast.error("Escribe un título");
        setLoading(true);
        const { error } = await supabaseBrowser().from("tasks").insert({ client_id: clientId, post_id: postId, project_id: projectId, title: f.title.trim(), description: `Publicación: ${postTitle}`, owner_id: f.owner_id || null, due_date: f.due_date || null, priority: f.priority });
        setLoading(false);
        if (error) return toast.error(error.message);
        toast.success("Tarea creada"); onClose(); setF({ title: "", owner_id: "", due_date: "", priority: "medium" });
      }}>Crear tarea</Button></>}>
      <div className="mb-3 flex flex-wrap gap-1.5">{presets.map((p) => <button key={p} onClick={() => setF({ ...f, title: p })} className="rounded-full border border-line px-2.5 py-1 text-xs hover:border-rosa hover:text-rosa">{p}</button>)}</div>
      <div className="space-y-3">
        <Field label="Título"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Responsable"><Select value={f.owner_id} onChange={(e) => setF({ ...f, owner_id: e.target.value })}><option value="">—</option>{team.map((t) => <option key={t.id} value={t.id}>{t.full_name ?? t.email}</option>)}</Select></Field>
          <Field label="Fecha límite"><Input type="date" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></Field>
        </div>
      </div>
    </Modal>
  );
}

function CaptionSplitPreview({ post }: { post: { copy_out: string | null; hook: string | null; cta: string | null; hashtags: string | null } }) {
  const c = splitCaption(post);
  if (!c.hook && !c.body && !c.cta && !c.hashtags) return null;
  const row = (l: string, v: string) => v ? <div className="flex gap-3"><span className="w-16 shrink-0 text-[10px] font-medium uppercase tracking-wider text-carbon/40">{l}</span><span className="whitespace-pre-line text-xs text-carbon/75">{v}</span></div> : null;
  return (
    <div className="mt-2 space-y-1.5 rounded-lg bg-crema-deep/60 p-3">
      <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-carbon/45">Así se separa en el entregable</p>
      {row("Hook", c.hook)}{row("Cuerpo", c.body)}{row("CTA", c.cta)}{row("Hashtags", c.hashtags)}
      {!c.cta && <p className="text-[10px] text-carbon/40">Sin CTA detectado: si lleva uno, ponlo en su propia línea al final (antes de los hashtags).</p>}
    </div>
  );
}
