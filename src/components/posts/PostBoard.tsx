"use client";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, Copy, LayoutGrid, List, Search, Trash2, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button, Input, Select, Tabs, useConfirm, Empty } from "@/components/ui";
import { PostCalendar } from "./PostCalendar";
import { PostCards, PostTable } from "./PostTable";
import { FORMATS, PLATFORMS, POST_STATUS, POST_STATUS_ORDER } from "@/lib/constants";
import { errMsg } from "@/lib/utils";
import type { Post, PostStatus, Profile } from "@/lib/types";

export type BoardPost = Post & { clients?: { trade_name: string; accent_color: string | null } };
type View = "table" | "calendar" | "cards";

export function PostBoard({ posts, setPosts, month, hrefFor, onAdd, reload, showClient, team = [], initialStatus, allowReorder = true }: {
  posts: BoardPost[]; setPosts: (fn: (p: BoardPost[]) => BoardPost[]) => void; month: Date; hrefFor: (p: BoardPost) => string;
  onAdd?: (date?: string) => void; reload: () => void; showClient?: boolean; team?: Profile[]; initialStatus?: PostStatus[]; allowReorder?: boolean;
}) {
  const [view, setView] = useState<View>("table");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>(initialStatus?.join(",") ?? "");
  const [format, setFormat] = useState("");
  const [platform, setPlatform] = useState("");
  const [pillar, setPillar] = useState("");
  const [owner, setOwner] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const { confirm, node } = useConfirm();
  const sb = supabaseBrowser();

  const pillars = useMemo(() => [...new Set(posts.map((p) => p.pillar).filter(Boolean))] as string[], [posts]);
  const filtered = useMemo(() => posts.filter((p) =>
    (!q || [p.title, p.concept, p.copy_out, p.hook, p.clients?.trade_name].some((x) => x?.toLowerCase().includes(q.toLowerCase()))) &&
    (!status || status.split(",").includes(p.status)) && (!format || p.format === format) &&
    (!platform || p.platform === platform) && (!pillar || p.pillar === pillar) && (!owner || p.owner_id === owner),
  ), [posts, q, status, format, platform, pillar, owner]);
  const sorted = useMemo(() => [...filtered].sort((a, b) =>
    (a.number ?? 999) - (b.number ?? 999) || (a.scheduled_date ?? "9").localeCompare(b.scheduled_date ?? "9")), [filtered]);
  const filtering = !!(q || status || format || platform || pillar || owner);

  async function move(id: string, date: string) {
    const prev = posts;
    setPosts((ps) => ps.map((p) => (p.id === id ? { ...p, scheduled_date: date } : p)));
    const { error } = await sb.from("posts").update({ scheduled_date: date }).eq("id", id);
    if (error) { toast.error(error.message); setPosts(() => prev); } else toast.success("Fecha actualizada");
  }

  async function reorder(ids: string[]) {
    const map = new Map(ids.map((id, i) => [id, i + 1]));
    setPosts((ps) => ps.map((p) => (map.has(p.id) ? { ...p, number: map.get(p.id)! } : p)));
    const results = await Promise.all(ids.map((id, i) => sb.from("posts").update({ number: i + 1 }).eq("id", id)));
    const err = results.find((r: { error: { message: string } | null }) => r.error);
    if (err?.error) { toast.error(err.error.message); reload(); }
  }

  async function bulkStatus(s: PostStatus) {
    const ids = [...selected];
    const { error } = await sb.from("posts").update({ status: s }).in("id", ids);
    if (error) return toast.error(error.message);
    toast.success(`${ids.length} publicaciones → ${POST_STATUS[s].label}`);
    setSelected(new Set()); reload();
  }

  async function bulkDuplicate() {
    try {
      const src = posts.filter((p) => selected.has(p.id));
      const rows = src.map((p) => {
        const { id: _i, created_at: _c, updated_at: _u, clients: _cl, current_version: _v, approved_version: _av, approved_at: _aa, approved_by: _ab,
          published_at: _pa, external_post_id: _e, ...rest } = p as BoardPost & Record<string, unknown>;
        void _i; void _c; void _u; void _cl; void _v; void _av; void _aa; void _ab; void _pa; void _e;
        const r = rest as Record<string, unknown>;
        delete r.content_hash; delete r.approved_hash; delete r.created_by;
        return { ...r, title: `${p.title} (copia)`, status: "idea", publish_mode: "none" };
      });
      const { error } = await sb.from("posts").insert(rows);
      if (error) throw error;
      toast.success(`${rows.length} duplicadas`); setSelected(new Set()); reload();
    } catch (e) { toast.error(errMsg(e)); }
  }

  async function bulkDelete() {
    if (!(await confirm(`¿Eliminar ${selected.size} publicaciones?`, "Se eliminarán con sus versiones, comentarios y aprobaciones."))) return;
    const { error } = await sb.from("posts").delete().in("id", [...selected]);
    if (error) return toast.error(error.message);
    toast.success("Eliminadas"); setSelected(new Set()); reload();
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Tabs value={view} onChange={setView} items={[
          { value: "table", label: <><List className="h-3.5 w-3.5" />Tabla</> },
          { value: "calendar", label: <><CalendarDays className="h-3.5 w-3.5" />Calendario</> },
          { value: "cards", label: <><LayoutGrid className="h-3.5 w-3.5" />Tarjetas</> },
        ]} />
        <div className="relative min-w-[180px] flex-1 sm:max-w-[240px]">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-carbon/35" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" className="h-9 pl-8" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-auto text-xs">
          <option value="">Todos los estados</option>
          {initialStatus && initialStatus.length > 1 && <option value={initialStatus.join(",")}>Filtro del panel</option>}
          {POST_STATUS_ORDER.map((s) => <option key={s} value={s}>{POST_STATUS[s].label}</option>)}
        </Select>
        <Select value={format} onChange={(e) => setFormat(e.target.value)} className="h-9 w-auto text-xs">
          <option value="">Formato</option>{Object.entries(FORMATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select value={platform} onChange={(e) => setPlatform(e.target.value)} className="h-9 w-auto text-xs">
          <option value="">Red</option>{Object.entries(PLATFORMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        {pillars.length > 0 && (
          <Select value={pillar} onChange={(e) => setPillar(e.target.value)} className="h-9 w-auto text-xs">
            <option value="">Pilar</option>{pillars.map((p) => <option key={p}>{p}</option>)}
          </Select>
        )}
        {team.length > 0 && (
          <Select value={owner} onChange={(e) => setOwner(e.target.value)} className="h-9 w-auto text-xs">
            <option value="">Responsable</option>{team.map((t) => <option key={t.id} value={t.id}>{t.full_name ?? t.email}</option>)}
          </Select>
        )}
        {filtering && <Button size="sm" variant="ghost" onClick={() => { setQ(""); setStatus(""); setFormat(""); setPlatform(""); setPillar(""); setOwner(""); }}><X className="h-3 w-3" />Limpiar</Button>}
      </div>

      {selected.size > 0 && (
        <div className="sticky top-16 z-10 mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm text-crema shadow-pop">
          <span className="mr-2">{selected.size} seleccionadas</span>
          <select onChange={(e) => { if (e.target.value) bulkStatus(e.target.value as PostStatus); e.target.value = ""; }} className="rounded-md bg-white/10 px-2 py-1 text-xs outline-none" defaultValue="">
            <option value="" className="text-carbon">Cambiar estado…</option>
            {POST_STATUS_ORDER.filter((s) => s !== "approved").map((s) => <option key={s} value={s} className="text-carbon">{POST_STATUS[s].label}</option>)}
          </select>
          <Button size="sm" variant="ghost" className="text-crema hover:bg-white/10 hover:text-crema" onClick={bulkDuplicate}><Copy className="h-3.5 w-3.5" />Duplicar</Button>
          <Button size="sm" variant="ghost" className="text-crema hover:bg-white/10 hover:text-crema" onClick={bulkDelete}><Trash2 className="h-3.5 w-3.5" />Eliminar</Button>
          <button className="ml-auto text-crema/60 hover:text-crema" onClick={() => setSelected(new Set())}><X className="h-4 w-4" /></button>
        </div>
      )}

      {posts.length === 0 ? (
        <Empty title="Esta parrilla está vacía" action={onAdd && <Button variant="primary" onClick={() => onAdd()}>Añadir publicación</Button>}>
          Crea publicaciones una por una, duplica un mes anterior o parte de una plantilla.
        </Empty>
      ) : view === "table" ? (
        sorted.length ? <PostTable posts={sorted} hrefFor={hrefFor} selected={selected} setSelected={setSelected} onReorder={allowReorder && !filtering ? reorder : undefined} showClient={showClient} /> : <p className="py-10 text-center text-sm text-carbon/45">Sin resultados con estos filtros.</p>
      ) : view === "calendar" ? (
        <PostCalendar month={month} posts={filtered} hrefFor={hrefFor} onMove={move} onAdd={onAdd} showClient={showClient} />
      ) : (
        <PostCards posts={sorted} hrefFor={hrefFor} selected={selected} setSelected={setSelected} onReorder={allowReorder && !filtering ? reorder : undefined} />
      )}
      {node}
    </div>
  );
}
