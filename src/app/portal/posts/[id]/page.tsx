"use client";
import Link from "next/link";
import { use, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Check, ClipboardCopy, Download, MessageSquareWarning } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData, useSession } from "@/lib/hooks";
import { usePortal } from "@/components/portal/PortalShell";
import { Button, Modal, PageLoader, StatusBadge, Textarea, Tabs } from "@/components/ui";
import { RichText } from "@/components/ui/RichText";
import { PostPreview } from "@/components/posts/Preview";
import { Comments } from "@/components/posts/Comments";
import { VersionHistory } from "@/components/posts/History";
import { reviewPost } from "@/lib/content";
import { FORMATS, PLATFORMS } from "@/lib/constants";
import { downloadUrl } from "@/lib/storage";
import { errMsg, fmtDate, stripHtml } from "@/lib/utils";
import type { Post } from "@/lib/types";

export default function PortalPost({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { profile } = useSession();
  const { client } = usePortal();
  const [mode, setMode] = useState<null | "changes">(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"comments" | "history">("comments");
  const [hk, setHk] = useState(0);
  const { data: post, setData, loading, error } = useData(async () => must(await supabaseBrowser().from("posts").select("*").eq("id", id).single()) as Post, [id]);

  if (loading) return <PageLoader />;
  if (error || !post) return <p className="py-20 text-center text-sm text-carbon/55">Esta publicación no está disponible.</p>;
  const canReview = post.status === "pending_client";

  async function decide(d: "approved" | "changes_requested") {
    setBusy(true);
    try {
      const p = await reviewPost(post!.id, d, d === "changes_requested" ? comment : undefined);
      setData(p); setMode(null); setComment(""); setHk((k) => k + 1);
      toast.success(d === "approved" ? "¡Gracias! Contenido aprobado." : "Enviamos tus comentarios al equipo.");
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }

  const sec = (label: string, children: React.ReactNode) => children ? <section className="border-b border-line py-5"><p className="eyebrow mb-2">{label}</p><div className="text-[15px] leading-relaxed text-carbon">{children}</div></section> : null;

  return (
    <div className="animate-in">
      <Link href="/portal" className="mb-6 inline-flex items-center gap-1 text-sm text-carbon/50 hover:text-navy"><ArrowLeft className="h-4 w-4" />Volver</Link>
      <div className="grid gap-10 lg:grid-cols-[400px_1fr]">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <PostPreview post={post} clientName={client?.trade_name ?? ""} logoUrl={client?.logoUrl} />
          <div className="mt-3 flex flex-wrap gap-2">
            {post.cover_path && <Button size="sm" onClick={async () => window.open(await downloadUrl(post.cover_path!), "_blank")}><Download className="h-3.5 w-3.5" />Diseño</Button>}
            {post.final_path && <Button size="sm" onClick={async () => window.open(await downloadUrl(post.final_path!), "_blank")}><Download className="h-3.5 w-3.5" />{post.format === "reel" || post.format === "video" ? "Video" : "Archivo final"}</Button>}
            {post.format === "carousel" && post.slides.filter((s) => s.image_path).map((s, i) => (
              <Button key={s.id} size="sm" variant="ghost" onClick={async () => window.open(await downloadUrl(s.image_path!), "_blank")}><Download className="h-3.5 w-3.5" />Slide {i + 1}</Button>
            ))}
            <Button size="sm" variant="ghost" onClick={async () => { await navigator.clipboard.writeText([stripHtml(post.copy_out), post.hashtags].filter(Boolean).join("\n\n")); toast.success("Caption copiado"); }}><ClipboardCopy className="h-3.5 w-3.5" />Copiar caption</Button>
          </div>
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-3"><StatusBadge status={post.status} /><span className="text-xs text-carbon/45">Versión {post.current_version || 1}</span></div>
          <h1 className="display mt-3 text-[2.2rem] leading-tight text-navy">{post.title}</h1>
          <p className="mt-2 text-sm text-carbon/55">{PLATFORMS[post.platform] ?? post.platform} · {FORMATS[post.format]} · {fmtDate(post.scheduled_date, "EEEE d 'de' MMMM")}{post.scheduled_time ? `, ${post.scheduled_time.slice(0, 5)} h` : ""}</p>

          {canReview && (
            <div className="mt-6 rounded-2xl border border-rosa/25 bg-rosa/[.04] p-5">
              <p className="text-sm font-medium text-carbon">¿Todo listo con esta pieza?</p>
              <p className="mt-1 text-xs text-carbon/55">Al aprobar, quedará registrada esta versión. Si después cambia algo, te pediremos una nueva aprobación.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="primary" loading={busy} onClick={() => decide("approved")}><Check className="h-4 w-4" />Aprobar</Button>
                <Button onClick={() => setMode("changes")}><MessageSquareWarning className="h-4 w-4" />Solicitar cambios</Button>
              </div>
            </div>
          )}
          {post.status === "approved" && post.approved_at && <p className="mt-6 rounded-xl bg-lima/25 px-4 py-3 text-sm">Aprobaste la versión {post.approved_version} el {fmtDate(post.approved_at, "d 'de' MMMM, HH:mm")}.</p>}
          {post.status === "published" && post.published_at && <p className="mt-6 rounded-xl bg-carbon/5 px-4 py-3 text-sm">Publicado el {fmtDate(post.published_at, "d 'de' MMMM")}.</p>}

          <div className="mt-4">
            {sec("Concepto", post.concept)}
            {sec("Hook", post.hook)}
            {sec("Copy in", post.copy_in && <p className="whitespace-pre-line">{post.copy_in}</p>)}
            {sec("Copy out", post.copy_out && <RichText readOnly value={post.copy_out} />)}
            {sec("CTA", post.cta)}
            {sec("Hashtags", post.hashtags && <span className="text-navy/80">{post.hashtags}</span>)}
            {post.format === "carousel" && post.slides.length > 0 && sec("Diapositivas", <ol className="space-y-2">{post.slides.map((s, i) => <li key={s.id} className="flex gap-3"><span className="display text-navy">{i + 1}</span><span>{s.text}{s.copy_in && <span className="block text-sm text-carbon/55">{s.copy_in}</span>}</span></li>)}</ol>)}
            {sec("Guion", post.script && <RichText readOnly value={post.script} />)}
            {post.scenes.length > 0 && sec("Escenas", <ol className="space-y-2 text-sm">{post.scenes.map((s, i) => <li key={s.id}><b>E{i + 1}.</b> {s.description}{s.on_screen_text && <span className="block text-carbon/55">Texto: {s.on_screen_text}</span>}{s.voice && <span className="block text-carbon/55">Voz: {s.voice}</span>}</li>)}</ol>)}
          </div>

          <div className="mt-8">
            <Tabs value={tab} onChange={setTab} className="mb-4" items={[{ value: "comments", label: "Comentarios" }, { value: "history", label: "Versiones y aprobaciones" }]} />
            {tab === "comments" ? <Comments key={hk} target={{ post_id: post.id }} allowInternal={false} currentUserId={profile.id} version={post.current_version || undefined} /> : <VersionHistory postId={post.id} refreshKey={hk} />}
          </div>
        </div>
      </div>
      <Modal open={mode === "changes"} onClose={() => setMode(null)} size="sm" title="¿Qué te gustaría ajustar?"
        footer={<><Button variant="ghost" onClick={() => setMode(null)}>Cancelar</Button><Button variant="accent" loading={busy} disabled={!comment.trim()} onClick={() => decide("changes_requested")}>Enviar cambios</Button></>}>
        <Textarea autoFocus value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Describe los cambios: texto, imagen, fecha…" className="min-h-[120px]" />
      </Modal>
    </div>
  );
}
