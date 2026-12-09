"use client";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Bell, CheckCircle2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Button, Empty, PageHeader, PageLoader, StatusBadge, Tabs } from "@/components/ui";
import { useSignedUrls } from "@/lib/storage";
import { FORMATS } from "@/lib/constants";
import { fmtDate } from "@/lib/utils";
import type { Approval, Post } from "@/lib/types";

type P = Post & { clients?: { trade_name: string } };

export default function ApprovalsPage() {
  const [tab, setTab] = useState<"pending" | "changes" | "history">("pending");
  const { data, loading } = useData(async () => {
    const sb = supabaseBrowser();
    const [posts, history] = await Promise.all([
      sb.from("posts").select("*, clients(trade_name)").in("status", ["pending_client", "changes_requested", "internal_review"]).order("scheduled_date", { nullsFirst: false }),
      sb.from("approvals").select("*, profiles:user_id(full_name,email), posts(title,client_id,clients(trade_name))").order("created_at", { ascending: false }).limit(60),
    ]);
    return { posts: must(posts) as P[], history: must(history) as (Approval & { posts: { title: string; client_id: string; clients: { trade_name: string } } })[] };
  }, []);
  const list = (data?.posts ?? []).filter((p) => (tab === "pending" ? p.status === "pending_client" : p.status === "changes_requested" || p.status === "internal_review"));
  const urls = useSignedUrls(list.map((p) => p.cover_path));

  async function remind(p: P) {
    const { data: members } = await supabaseBrowser().from("client_members").select("user_id").eq("client_id", p.client_id).eq("member_role", "client");
    toast.info((members ?? []).length ? "El cliente ve esta pieza en su portal y recibe recordatorio automático a los 2 días. Para un aviso inmediato usa WhatsApp o correo desde la ficha del cliente." : "Este cliente aún no tiene usuarios en el portal: invítalo desde Accesos.");
  }

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Flujo de revisión" title="Aprobaciones">Lo que espera al cliente, lo que regresó con cambios y el historial de decisiones.</PageHeader>
      <Tabs value={tab} onChange={setTab} className="mb-6" items={[
        { value: "pending", label: `Con el cliente (${data?.posts.filter((p) => p.status === "pending_client").length ?? 0})` },
        { value: "changes", label: `Cambios y revisión (${data?.posts.filter((p) => p.status !== "pending_client").length ?? 0})` },
        { value: "history", label: "Historial" },
      ]} />
      {loading || !data ? <PageLoader /> : tab === "history" ? (
        data.history.length === 0 ? <Empty title="Sin decisiones registradas" /> : (
          <ul className="divide-y divide-line border-y border-line">
            {data.history.map((a) => (
              <li key={a.id}><Link href={`/clients/${a.posts.client_id}/posts/${a.post_id}`} className="flex flex-wrap items-center gap-4 py-3 text-sm hover:bg-white/50">
                <span className="w-28 text-xs text-carbon/45">{fmtDate(a.created_at, "d MMM, HH:mm")}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{a.posts.title}</span><span className="text-xs text-carbon/45">{a.posts.clients.trade_name} · {a.profiles?.full_name ?? a.profiles?.email} · v{a.version}</span>{a.comment && <span className="block text-xs text-carbon/60">“{a.comment}”</span>}</span>
                <span className={a.decision === "approved" ? "text-xs font-medium text-lima-deep" : "text-xs font-medium text-rosa"}>{a.decision === "approved" ? "Aprobada" : "Cambios"}</span>
              </Link></li>
            ))}
          </ul>
        )
      ) : list.length === 0 ? <Empty icon={<CheckCircle2 className="h-8 w-8" />} title="Nada pendiente aquí" /> : (
        <ul className="divide-y divide-line border-y border-line">
          {list.map((p) => (
            <li key={p.id} className="flex items-center gap-4 py-3">
              <div className="h-14 w-11 shrink-0 overflow-hidden rounded bg-crema-deep" style={!p.cover_path && p.placeholder_color ? { background: p.placeholder_color } : undefined}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.cover_path && urls[p.cover_path] && <img src={urls[p.cover_path]} alt="" className="h-full w-full object-cover" />}
              </div>
              <Link href={`/clients/${p.client_id}/posts/${p.id}`} className="min-w-0 flex-1">
                <span className="block truncate font-medium hover:text-rosa">{p.title}</span>
                <span className="text-xs text-carbon/45">{p.clients?.trade_name} · {FORMATS[p.format]} · {fmtDate(p.scheduled_date, "d MMM")} · v{p.current_version}</span>
              </Link>
              <StatusBadge status={p.status} />
              {p.status === "pending_client" && <Button size="icon" variant="ghost" title="Recordatorio" onClick={() => remind(p)}><Bell className="h-3.5 w-3.5" /></Button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
