"use client";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData, useSession } from "@/lib/hooks";
import { usePortal } from "@/components/portal/PortalShell";
import { PageLoader, StatusBadge } from "@/components/ui";
import { FORMATS } from "@/lib/constants";
import { useSignedUrls } from "@/lib/storage";
import { fmtDate } from "@/lib/utils";
import type { Post } from "@/lib/types";

export default function PortalHome() {
  const { client } = usePortal();
  const { profile } = useSession();
  const { data, loading } = useData(async () => {
    if (!client) return null;
    const today = new Date().toISOString().slice(0, 10);
    return must(await supabaseBrowser().from("posts").select("*").eq("client_id", client.id).or(`status.in.(pending_client,changes_requested),scheduled_date.gte.${today}`).order("scheduled_date", { nullsFirst: false }).limit(60)) as Post[];
  }, [client?.id]);
  const urls = useSignedUrls((data ?? []).map((p) => p.cover_path));
  if (!client) return null;
  const pending = (data ?? []).filter((p) => p.status === "pending_client");
  const changes = (data ?? []).filter((p) => p.status === "changes_requested");
  const upcoming = (data ?? []).filter((p) => ["approved", "scheduled", "published"].includes(p.status)).slice(0, 8);
  const first = (profile.full_name ?? "").split(" ")[0];

  return (
    <div className="animate-in">
      <p className="eyebrow mb-3">{client.trade_name}</p>
      <h1 className="display text-[2.4rem] leading-tight text-navy">Hola{first ? `, ${first}` : ""}<span className="text-rosa">.</span></h1>
      <p className="mt-2 text-carbon/60">{pending.length ? `Tienes ${pending.length} ${pending.length === 1 ? "pieza" : "piezas"} esperando tu revisión.` : "Todo tu contenido está al día."}</p>

      {loading ? <PageLoader /> : (
        <>
          {pending.length > 0 && (
            <section className="mt-10">
              <h2 className="display mb-4 text-xl text-navy">Para revisar</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {pending.map((p) => (
                  <Link key={p.id} href={`/portal/posts/${p.id}`} className="group overflow-hidden rounded-2xl border border-line bg-white transition hover:shadow-soft">
                    <div className="aspect-[4/3] bg-crema-deep" style={!p.cover_path && p.placeholder_color ? { background: p.placeholder_color } : undefined}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.cover_path && urls[p.cover_path] && <img src={urls[p.cover_path]} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="flex items-center justify-between p-4">
                      <div className="min-w-0"><p className="truncate font-medium">{p.title}</p><p className="text-xs text-carbon/50">{FORMATS[p.format]} · {fmtDate(p.scheduled_date, "EEEE d MMM")}</p></div>
                      <span className="flex items-center gap-1 text-sm font-medium text-rosa">Revisar<ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {changes.length > 0 && (
            <section className="mt-10">
              <h2 className="display mb-3 text-xl text-navy">En ajustes por ECCOLA</h2>
              <ul className="divide-y divide-line border-y border-line">{changes.map((p) => <li key={p.id}><Link href={`/portal/posts/${p.id}`} className="flex items-center justify-between py-3 text-sm hover:text-rosa"><span>{p.title}</span><StatusBadge status={p.status} /></Link></li>)}</ul>
            </section>
          )}
          <section className="mt-10">
            <div className="mb-3 flex items-baseline justify-between"><h2 className="display text-xl text-navy">Próximas publicaciones</h2><Link href="/portal/calendar" className="text-xs text-carbon/50 hover:text-rosa">Ver calendario →</Link></div>
            {upcoming.length === 0 ? <p className="text-sm text-carbon/45">Sin publicaciones aprobadas próximas.</p> : (
              <ul className="divide-y divide-line border-y border-line">
                {upcoming.map((p) => (
                  <li key={p.id}><Link href={`/portal/posts/${p.id}`} className="flex items-center gap-4 py-3 text-sm hover:bg-white/50">
                    <span className="w-24 text-xs text-carbon/50">{fmtDate(p.scheduled_date, "EEE d MMM")}</span>
                    <span className="flex-1 truncate">{p.title}</span>
                    {p.status === "approved" && <CheckCircle2 className="h-4 w-4 text-lima-deep" />}
                    <StatusBadge status={p.status} />
                  </Link></li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
