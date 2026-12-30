"use client";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData, useSession } from "@/lib/hooks";
import { usePortal } from "@/components/portal/PortalShell";
import { PageLoader, StatusBadge } from "@/components/ui";
import { FORMATS } from "@/lib/constants";
import { useSignedUrls } from "@/lib/storage";
import { cn, effectiveStatus, fmtDate, money } from "@/lib/utils";
import { PAYMENT_CONCEPT, PAYMENT_STATUS } from "@/lib/constants";
import type { Package, Payment, Post } from "@/lib/types";
import { nextPending } from "@/lib/billing";

export default function PortalHome() {
  const { client } = usePortal();
  const { agency } = useSession();
  const { data: extra } = useData(async () => {
    if (!client) return null;
    const sb = supabaseBrowser();
    const [c, pay] = await Promise.all([
      sb.from("clients").select("payment_frequency, package_price, packages(name, summary, description, price)").eq("id", client.id).single(),
      sb.from("payments").select("*").eq("client_id", client.id).order("due_date", { ascending: false, nullsFirst: false }).limit(24),
    ]);
    const row = c.data as unknown as { payment_frequency: string; package_price: number | null; packages: Pick<Package, "name" | "summary" | "description" | "price"> | null } | null;
    return { pkg: row?.packages ?? null, price: row?.package_price ?? row?.packages?.price ?? null, frequency: row?.payment_frequency, payments: (pay.data ?? []) as Payment[] };
  }, [client?.id]);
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
  const first = client.greeting_name?.trim() || client.trade_name.split(" ")[0];
  const deadline = agency?.change_deadline_day ?? 25;

  return (
    <div className="animate-in">
      <p className="eyebrow mb-3">{client.trade_name}</p>
      <h1 className="display text-[2.4rem] leading-tight text-navy">Hola{first ? `, ${first}` : ""}<span className="text-rosa">.</span></h1>
      <p className="mt-2 text-carbon/60">{pending.length ? `Tienes ${pending.length} ${pending.length === 1 ? "pieza" : "piezas"} esperando tu revisión.` : "Todo tu contenido está al día."}</p>

      {extra?.pkg && (
        <section className="mt-8 overflow-hidden rounded-2xl bg-navy p-6 text-crema">
          <p className="text-[11px] uppercase tracking-[.16em] text-lima">Tu paquete</p>
          <p className="mt-2 max-w-2xl text-lg leading-snug">
            Te recordamos que tu paquete es <b className="text-lima">{extra.pkg.name}</b>{extra.pkg.summary ? <>, que incluye <b>{extra.pkg.summary.replace(/ · /g, ", ").replace(/, ([^,]*)$/, " y $1")}</b></> : null}.
            {" "}Tu fecha límite para solicitar cambios es el <b>{deadline} de cada mes</b>. {agency?.portal_package_message ?? "¡Hagámoslo distinto!"}
          </p>
          {extra.pkg.description && (
            <details className="mt-3 text-sm text-crema/70">
              <summary className="cursor-pointer select-none text-crema/60 hover:text-crema">Ver todo lo que incluye</summary>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">{extra.pkg.description.split("\n").map((l) => <li key={l}>· {l}</li>)}</ul>
            </details>
          )}
        </section>
      )}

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

          {extra && extra.payments.length > 0 && (
            <section className="mt-10">
              <h2 className="display mb-1 text-xl text-navy">Resumen de inversión</h2>
              <p className="mb-4 text-sm text-carbon/55">
                {extra.pkg ? <>Paquete {extra.pkg.name}: {money(extra.price)} al mes{extra.frequency === "biweekly" && extra.price ? `, en pagos quincenales de ${money(extra.price / 2)}` : ""}. </> : null}
                La pauta (publicidad) se registra aparte.
              </p>
              {(() => { const n = nextPending(extra.payments); return n ? (
                <p className={cn("mb-4 rounded-xl px-4 py-3 text-sm", effectiveStatus(n) === "overdue" ? "bg-rosa/15" : "bg-lima/25")}>
                  {effectiveStatus(n) === "overdue" ? "Tienes un pago vencido" : "Tu próximo pago"}: <b>{money(Number(n.amount))}</b> · {PAYMENT_CONCEPT[n.concept]} · fecha límite <b>{fmtDate(n.due_date, "d 'de' MMMM")}</b>
                </p>
              ) : null; })()}
              <ul className="divide-y divide-line border-y border-line">
                {extra.payments.map((p) => {
                  const st = effectiveStatus(p);
                  return (
                    <li key={p.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                      <span className="w-24 text-xs text-carbon/50">{st === "paid" && p.paid_at ? <>Pagado<br />{fmtDate(p.paid_at, "d MMM yy")}</> : <>Fecha límite<br />{fmtDate(p.due_date, "d MMM yy")}</>}</span>
                      <span className="min-w-0 flex-1"><span className="font-medium">{PAYMENT_CONCEPT[p.concept]}</span>{p.description && <span className="block truncate text-xs text-carbon/50">{p.description}</span>}</span>
                      <span className="w-24 text-right">{money(Number(p.amount))}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", PAYMENT_STATUS[st]!.cls)}>{PAYMENT_STATUS[st]!.label}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
