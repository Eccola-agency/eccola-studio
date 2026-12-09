"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { addMonths, endOfMonth, format, startOfMonth, startOfWeek, subMonths } from "date-fns";
import { es } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Button, PageLoader, Select, StatusBadge, Tabs } from "@/components/ui";
import { PostCalendar, monthLabel } from "./PostCalendar";
import { QuickPostModal } from "./QuickCreate";
import { FORMATS, PLATFORMS, POST_STATUS, POST_STATUS_ORDER } from "@/lib/constants";
import { fmtDate } from "@/lib/utils";
import type { Client, Post, Profile, Project } from "@/lib/types";

type CP = Post & { clients?: { trade_name: string; accent_color: string | null } };

export function CalendarView({ clientId, title = "Calendario" }: { clientId?: string; title?: string }) {
  const [anchor, setAnchor] = useState(() => startOfMonth(new Date()));
  const [view, setView] = useState<"month" | "week" | "list" | "editorial">("month");
  const [f, setF] = useState({ client: "", project: "", platform: "", format: "", status: "", owner: "" });
  const [add, setAdd] = useState<string | null>(null);
  const from = format(startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 }), "yyyy-MM-dd");
  const to = format(endOfMonth(anchor), "yyyy-MM-dd");

  const { data, setData, loading, reload } = useData(async () => {
    const sb = supabaseBrowser();
    let q = sb.from("posts").select("*, clients(trade_name,accent_color)").neq("status", "archived")
      .or(`and(scheduled_date.gte.${from},scheduled_date.lte.${format(addMonths(endOfMonth(anchor), 0), "yyyy-MM-dd")}),scheduled_date.is.null`);
    if (clientId) q = q.eq("client_id", clientId);
    const [posts, clients, projects, team] = await Promise.all([
      q.order("scheduled_date"),
      clientId ? Promise.resolve({ data: [] }) : sb.from("clients").select("id,trade_name").neq("status", "archived").order("trade_name"),
      (clientId ? sb.from("projects").select("id,name").eq("client_id", clientId) : sb.from("projects").select("id,name")).order("name"),
      sb.from("profiles").select("id,full_name,email").in("role", ["admin", "collaborator"]),
    ]);
    const all = must(posts) as CP[];
    // Sin fecha: solo los del mes actual de su parrilla para no saturar
    return {
      posts: all.filter((p) => p.scheduled_date || clientId),
      clients: (clients.data ?? []) as Pick<Client, "id" | "trade_name">[],
      projects: (projects.data ?? []) as Pick<Project, "id" | "name">[],
      team: (team.data ?? []) as Pick<Profile, "id" | "full_name" | "email">[],
    };
  }, [clientId, from, to]);

  const posts = useMemo(() => (data?.posts ?? []).filter((p) =>
    (!f.client || p.client_id === f.client) && (!f.project || p.project_id === f.project) && (!f.platform || p.platform === f.platform) &&
    (!f.format || p.format === f.format) && (!f.status || p.status === f.status) && (!f.owner || p.owner_id === f.owner)), [data, f]);
  const inMonth = posts.filter((p) => p.scheduled_date && p.scheduled_date >= format(anchor, "yyyy-MM-dd") && p.scheduled_date <= to);

  async function move(id: string, date: string) {
    if (!data) return;
    const prev = data.posts;
    setData({ ...data, posts: prev.map((p) => (p.id === id ? { ...p, scheduled_date: date } : p)) });
    const { error } = await supabaseBrowser().from("posts").update({ scheduled_date: date }).eq("id", id);
    if (error) { toast.error(error.message); setData({ ...data, posts: prev }); } else toast.success(`Movida al ${fmtDate(date, "d MMM")}`);
  }

  const counts = { approved: inMonth.filter((p) => p.status === "approved" || p.status === "scheduled").length, pending: inMonth.filter((p) => p.status === "pending_client" || p.status === "changes_requested").length, published: inMonth.filter((p) => p.status === "published").length };
  const href = (p: CP) => `/clients/${p.client_id}/posts/${p.id}`;
  const sel = (k: keyof typeof f, label: string, opts: [string, string][]) => (
    <Select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="h-9 w-auto text-xs"><option value="">{label}</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
  );

  return (
    <div className="animate-in">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">{title}</p>
          <div className="flex items-center gap-2">
            <button onClick={() => setAnchor(subMonths(anchor, 1))} className="rounded-lg p-1.5 text-carbon/40 hover:bg-carbon/5"><ChevronLeft className="h-5 w-5" /></button>
            <h1 className="display min-w-[240px] text-center text-[2.1rem] leading-none text-navy">{monthLabel(anchor)}</h1>
            <button onClick={() => setAnchor(addMonths(anchor, 1))} className="rounded-lg p-1.5 text-carbon/40 hover:bg-carbon/5"><ChevronRight className="h-5 w-5" /></button>
            <Button size="sm" variant="ghost" onClick={() => setAnchor(startOfMonth(new Date()))}>Hoy</Button>
          </div>
        </div>
        <div className="flex gap-5 text-xs text-carbon/55">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-lima" />{counts.approved} aprobadas</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rosa" />{counts.pending} pendientes</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-carbon" />{counts.published} publicadas</span>
        </div>
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Tabs value={view} onChange={setView} items={[{ value: "month", label: "Mensual" }, { value: "week", label: "Semanal" }, { value: "list", label: "Lista" }, { value: "editorial", label: "Editorial" }]} />
        {!clientId && data && sel("client", "Cliente", data.clients.map((c) => [c.id, c.trade_name]))}
        {data && data.projects.length > 0 && sel("project", "Proyecto", data.projects.map((p) => [p.id, p.name]))}
        {sel("platform", "Red", Object.entries(PLATFORMS))}
        {sel("format", "Formato", Object.entries(FORMATS))}
        {sel("status", "Estado", POST_STATUS_ORDER.map((s) => [s, POST_STATUS[s].label]))}
        {data && sel("owner", "Responsable", data.team.map((t) => [t.id, t.full_name ?? t.email]))}
      </div>

      {loading || !data ? <PageLoader /> : view === "month" || view === "week" ? (
        <PostCalendar key={view} month={anchor} view={view} posts={posts} hrefFor={href} onMove={move} showClient={!clientId} onAdd={(d) => setAdd(d)} />
      ) : view === "list" ? (
        <ul className="divide-y divide-line border-y border-line">
          {inMonth.length === 0 && <li className="py-10 text-center text-sm text-carbon/45">Sin publicaciones este mes.</li>}
          {inMonth.map((p) => (
            <li key={p.id}><Link href={href(p)} className="flex items-center gap-4 py-3 text-sm hover:bg-white/50">
              <span className="w-28 shrink-0 text-xs text-carbon/50">{fmtDate(p.scheduled_date, "EEE d MMM")} {p.scheduled_time?.slice(0, 5)}</span>
              {!clientId && <span className="w-36 shrink-0 truncate text-xs" style={{ color: p.clients?.accent_color ?? undefined }}>{p.clients?.trade_name}</span>}
              <span className="min-w-0 flex-1 truncate font-medium">{p.title}</span>
              <span className="hidden w-24 text-xs text-carbon/50 sm:block">{FORMATS[p.format]}</span>
              <StatusBadge status={p.status} />
            </Link></li>
          ))}
        </ul>
      ) : (
        <Editorial posts={inMonth} href={href} showClient={!clientId} />
      )}
      <QuickPostModal open={!!add} onClose={() => setAdd(null)} clientId={clientId} date={add ?? undefined} onCreated={clientId ? () => reload() : undefined} />
    </div>
  );
}

function Editorial({ posts, href, showClient }: { posts: CP[]; href: (p: CP) => string; showClient: boolean }) {
  const weeks = useMemo(() => {
    const m = new Map<string, CP[]>();
    posts.forEach((p) => { const k = format(startOfWeek(new Date(p.scheduled_date + "T12:00:00"), { weekStartsOn: 1 }), "yyyy-MM-dd"); m.set(k, [...(m.get(k) ?? []), p]); });
    return [...m.entries()].sort();
  }, [posts]);
  if (!weeks.length) return <p className="py-10 text-center text-sm text-carbon/45">Sin publicaciones este mes.</p>;
  return (
    <div className="space-y-8">
      {weeks.map(([wk, items]) => (
        <section key={wk}>
          <h3 className="eyebrow mb-3">Semana del {format(new Date(wk + "T12:00:00"), "d 'de' MMMM", { locale: es })}</h3>
          <div className="overflow-x-auto rounded-[var(--radius-xl)] border border-line">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-crema-deep/50 text-[10px] uppercase tracking-wider text-carbon/45"><tr><th className="px-3 py-2 font-medium">Día</th>{showClient && <th className="font-medium">Cliente</th>}<th className="font-medium">Pieza</th><th className="font-medium">Formato</th><th className="font-medium">Pilar</th><th className="font-medium">Hook</th><th className="font-medium">Estado</th></tr></thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p.id} className="border-t border-line/70 hover:bg-white/60">
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-carbon/55">{fmtDate(p.scheduled_date, "EEE d")}</td>
                    {showClient && <td className="text-xs">{p.clients?.trade_name}</td>}
                    <td className="max-w-[220px] truncate pr-3"><Link href={href(p)} className="font-medium hover:text-rosa">{p.title}</Link></td>
                    <td className="text-xs text-carbon/60">{FORMATS[p.format]}</td>
                    <td className="text-xs text-carbon/60">{p.pillar ?? "—"}</td>
                    <td className="max-w-[240px] truncate pr-3 text-xs text-carbon/60">{p.hook ?? "—"}</td>
                    <td className="pr-3"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
