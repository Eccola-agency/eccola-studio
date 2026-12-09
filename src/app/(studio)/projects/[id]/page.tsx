"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useAutosave, useData, useSession } from "@/lib/hooks";
import { Button, Field, Input, PageLoader, SaveIndicator, Select, StatusBadge, Tabs, Textarea, useConfirm } from "@/components/ui";
import { DropZone } from "@/components/ui/upload";
import { TasksView } from "@/components/tasks/TasksView";
import { Comments } from "@/components/posts/Comments";
import { PROJECT_KINDS, PROJECT_STATUS } from "@/lib/constants";
import { downloadUrl } from "@/lib/storage";
import { fileSize, fmtDate } from "@/lib/utils";
import type { Asset, Post, Profile, Project } from "@/lib/types";

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { profile } = useSession();
  const { confirm, node } = useConfirm();
  const [tab, setTab] = useState<"tasks" | "content" | "files" | "comments">("tasks");
  const { data, loading, reload } = useData(async () => {
    const sb = supabaseBrowser();
    const p = must(await sb.from("projects").select("*, clients(trade_name)").eq("id", id).single()) as Project & { clients: { trade_name: string } };
    const [posts, assets, team] = await Promise.all([
      sb.from("posts").select("id,title,status,scheduled_date,client_id").eq("project_id", id).order("scheduled_date"),
      sb.from("assets").select("*").eq("project_id", id).order("created_at", { ascending: false }),
      sb.from("profiles").select("*").in("role", ["admin", "collaborator"]),
    ]);
    return { project: p, posts: (posts.data ?? []) as Post[], assets: (assets.data ?? []) as Asset[], team: (team.data ?? []) as Profile[] };
  }, [id]);
  const [f, setF] = useState<Project | null>(null);
  useEffect(() => { if (data) setF(data.project); }, [data]);
  const state = useAutosave(f, async (v) => {
    if (!v) return;
    if (!v.name.trim()) throw new Error("El nombre no puede quedar vacío");
    must(await supabaseBrowser().from("projects").update({ name: v.name, kind: v.kind, description: v.description, objectives: v.objectives, owner_id: v.owner_id, start_date: v.start_date || null, end_date: v.end_date || null, status: v.status }).eq("id", id).select("id").single());
  });
  if (loading || !data || !f) return <PageLoader />;
  const set = (k: keyof Project) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value || null } as Project);

  return (
    <div className="animate-in">
      <div className="mb-2 flex items-center gap-2 text-xs text-carbon/45">
        <Link href={`/clients/${f.client_id}/projects`} className="hover:text-rosa">{data.project.clients.trade_name}</Link> / Proyecto
        <span className="ml-auto"><SaveIndicator state={state} /></span>
      </div>
      <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="display mb-6 w-full bg-transparent text-[2.2rem] text-navy outline-none" />
      <div className="grid gap-10 xl:grid-cols-[1fr_320px]">
        <div>
          <Tabs value={tab} onChange={setTab} className="mb-5" items={[{ value: "tasks", label: "Tareas" }, { value: "content", label: `Contenido (${data.posts.length})` }, { value: "files", label: `Archivos (${data.assets.length})` }, { value: "comments", label: "Comentarios" }]} />
          {tab === "tasks" && <TasksView clientId={f.client_id} projectId={id} embedded />}
          {tab === "content" && (data.posts.length === 0 ? <p className="text-sm text-carbon/45">Asigna publicaciones a este proyecto desde su ficha (campo Proyecto).</p> : (
            <ul className="divide-y divide-line border-y border-line">{data.posts.map((p) => <li key={p.id}><Link href={`/clients/${p.client_id}/posts/${p.id}`} className="flex items-center gap-4 py-2.5 text-sm hover:text-rosa"><span className="w-20 text-xs text-carbon/45">{fmtDate(p.scheduled_date, "d MMM")}</span><span className="flex-1">{p.title}</span><StatusBadge status={p.status} /></Link></li>)}</ul>
          ))}
          {tab === "files" && (
            <div>
              <DropZone prefix={`clients/${f.client_id}/library`} multiple className="mb-4" onUploaded={async (r) => {
                const { error } = await supabaseBrowser().from("assets").insert(r.map(({ path, file }) => ({ client_id: f.client_id, project_id: id, name: file.name, storage_path: path, mime_type: file.type, size_bytes: file.size, category: file.type.startsWith("image/") ? "foto" : file.type.startsWith("video/") ? "video" : "documento" })));
                if (error) toast.error(error.message); else reload();
              }} />
              <ul className="divide-y divide-line border-y border-line">{data.assets.map((a) => <li key={a.id} className="flex items-center gap-3 py-2.5 text-sm"><span className="flex-1 truncate">{a.name}</span><span className="text-xs text-carbon/45">{fileSize(a.size_bytes)}</span><button className="link text-xs" onClick={async () => window.open(await downloadUrl(a.storage_path, a.name), "_blank")}>Descargar</button></li>)}</ul>
            </div>
          )}
          {tab === "comments" && <Comments target={{ project_id: id }} allowInternal={false} currentUserId={profile.id} />}
        </div>
        <aside className="space-y-3">
          <Field label="Estado"><Select value={f.status} onChange={set("status")}>{Object.entries(PROJECT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Tipo"><Select value={f.kind ?? ""} onChange={set("kind")}><option value="">—</option>{PROJECT_KINDS.map((k) => <option key={k}>{k}</option>)}</Select></Field>
          <Field label="Responsable"><Select value={f.owner_id ?? ""} onChange={set("owner_id")}><option value="">—</option>{data.team.map((t) => <option key={t.id} value={t.id}>{t.full_name ?? t.email}</option>)}</Select></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Inicio"><Input type="date" value={f.start_date ?? ""} onChange={set("start_date")} /></Field>
            <Field label="Fin"><Input type="date" value={f.end_date ?? ""} min={f.start_date ?? undefined} onChange={set("end_date")} /></Field>
          </div>
          <Field label="Descripción"><Textarea value={f.description ?? ""} onChange={set("description")} /></Field>
          <Field label="Objetivos"><Textarea value={f.objectives ?? ""} onChange={set("objectives")} /></Field>
          {profile.role === "admin" && <Button size="sm" variant="danger" onClick={async () => {
            if (!(await confirm("¿Eliminar proyecto?", "Las tareas y publicaciones se conservan, solo se desvinculan."))) return;
            const { error } = await supabaseBrowser().from("projects").delete().eq("id", id);
            if (error) return toast.error(error.message);
            router.replace("/projects");
          }}><Trash2 className="h-3.5 w-3.5" />Eliminar proyecto</Button>}
        </aside>
      </div>
      {node}
    </div>
  );
}
