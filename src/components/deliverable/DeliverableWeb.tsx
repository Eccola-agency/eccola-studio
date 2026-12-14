import { addDays, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { FORMATS, MONTHS, PLATFORMS, POST_STATUS } from "@/lib/constants";
import { normalizeUrl, socialUrl, whatsappUrl } from "@/lib/utils";
import type { DeliverableData } from "@/lib/deliverables";
import type { Post } from "@/lib/types";
import { PrintButton } from "./PrintButton";
import { cleanHtml } from "@/lib/sanitize";

/* eslint-disable @next/next/no-img-element */
export function DeliverableWeb({ d, pdfHref }: { d: DeliverableData; pdfHref: string }) {
  const sec = d.deliverable.sections;
  const showEccola = d.deliverable.mode !== "client";
  const showClient = d.deliverable.mode !== "eccola";
  const mlabel = d.month ? `${MONTHS[d.month.month - 1]} ${d.month.year}` : "";
  const monthDate = d.month ? new Date(d.month.year, d.month.month - 1, 1) : new Date();
  const grid = d.posts.filter((p) => p.platform === "instagram" && ["post", "carousel", "reel"].includes(p.format)).sort((a, b) => b.grid_position - a.grid_position);
  const cover = (p: Post) => { const c = p.cover_path ?? p.slides.find((s) => s.image_path)?.image_path; return c ? d.urls[c] : undefined; };
  const agencyLogo = d.agency?.logo_path ? d.urls[d.agency.logo_path] : undefined;
  const clientLogo = d.brand?.logo_path ? d.urls[d.brand.logo_path] : undefined;

  return (
    <div className="bg-crema">
      <div className="no-print fixed right-5 top-5 z-10 flex gap-2">
        <PrintButton />
        <a href={pdfHref} className="inline-flex h-9 items-center rounded-lg bg-rosa px-3.5 text-sm font-medium text-white">Descargar PDF</a>
      </div>

      {sec.cover && (
        <section className="relative flex min-h-[92vh] flex-col justify-between overflow-hidden bg-navy px-8 py-10 text-crema md:px-16 md:py-14">
          <div className="flex items-center justify-between">
            {showEccola ? (agencyLogo ? <img src={agencyLogo} alt="" className="h-8 w-auto" /> : <span className="display text-3xl lowercase">{d.agency?.trade_name ?? "eccola"}<span className="text-rosa">.</span></span>) : <span />}
            {showClient && clientLogo && <span className="rounded-xl bg-white p-3"><img src={clientLogo} alt={d.client.trade_name} className="h-12 w-auto max-w-[160px] object-contain" /></span>}
          </div>
          <div className="max-w-4xl">
            <p className="mb-4 text-[11px] uppercase tracking-[.2em] text-lima">{d.client.trade_name}{mlabel && ` · ${mlabel}`}</p>
            <h1 className="display text-5xl leading-[1.02] md:text-7xl">{d.deliverable.title}</h1>
            {d.month?.title && <p className="mt-5 text-lg text-crema/60">{d.month.title}</p>}
          </div>
          <div className="flex gap-2">{["#EB3772", "#C8D25E", "#FAF5EF"].map((c) => <span key={c} className="h-1.5 w-12 rounded-full" style={{ background: c }} />)}</div>
          <div className="pointer-events-none absolute -bottom-40 -right-40 h-[520px] w-[520px] rounded-full border border-crema/10" />
        </section>
      )}

      <div className="mx-auto max-w-5xl px-6 md:px-10">
        {(sec.objectives || sec.pillars) && (d.month?.objectives || (d.month?.pillars.length ?? 0) > 0) && (
          <section className="grid gap-12 border-b border-line py-20 md:grid-cols-2">
            {sec.objectives && d.month?.objectives && <div><p className="eyebrow mb-3">Objetivos</p><p className="display whitespace-pre-line text-2xl leading-snug text-navy">{d.month.objectives}</p></div>}
            {sec.pillars && (d.month?.pillars.length ?? 0) > 0 && (
              <div>
                <p className="eyebrow mb-3">Pilares de comunicación</p>
                <ul className="divide-y divide-line border-y border-line">
                  {d.month!.pillars.map((p) => (
                    <li key={p.name} className="flex items-start gap-3 py-3">
                      <span className="mt-1.5 h-2.5 w-2.5 rounded-full" style={{ background: p.color ?? "#EB3772" }} />
                      <span className="flex-1"><span className="block font-medium">{p.name}</span>{p.description && <span className="text-sm text-carbon/55">{p.description}</span>}</span>
                      <span className="text-xs text-carbon/45">{d.posts.filter((x) => x.pillar === p.name).length}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {sec.calendar && (
          <section className="border-b border-line py-20">
            <p className="eyebrow mb-3">Calendario</p>
            <h2 className="display mb-8 text-4xl text-navy">{mlabel}</h2>
            <MiniCalendar posts={d.posts} month={monthDate} />
          </section>
        )}

        {sec.grid && grid.length > 0 && (
          <section className="border-b border-line py-20">
            <p className="eyebrow mb-3">Instagram</p>
            <h2 className="display mb-8 text-4xl text-navy">Vista del feed</h2>
            <div className="mx-auto grid max-w-md grid-cols-3 gap-[3px]">
              {grid.map((p) => (
                <div key={p.id} className="aspect-[4/5] bg-crema-deep" style={!cover(p) && p.placeholder_color ? { background: p.placeholder_color } : undefined}>
                  {cover(p) && <img src={cover(p)} alt={p.title} className="h-full w-full object-cover" />}
                </div>
              ))}
            </div>
          </section>
        )}

        {sec.posts && (
          <section className="py-20">
            <p className="eyebrow mb-3">Contenido</p>
            <h2 className="display mb-12 text-4xl text-navy">Fichas de publicación</h2>
            <div className="space-y-20">
              {d.posts.map((p, i) => (
                <article key={p.id} className="break-inside-avoid">
                  {p.format === "carousel" && p.slides.length > 1 && (
                    <div className="mb-8">
                      <p className="eyebrow mb-3">Carrusel · {p.slides.length} imágenes</p>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        {p.slides.map((s, si) => (
                          <figure key={s.id}>
                            <div className="relative aspect-[4/5] overflow-hidden rounded-lg border border-line bg-crema-deep">
                              {s.image_path && d.urls[s.image_path] ? <img src={d.urls[s.image_path]} alt={`Diapositiva ${si + 1}`} className="h-full w-full object-contain" /> : <div className="flex h-full items-center justify-center text-xs text-carbon/40">En diseño</div>}
                              <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-navy text-[11px] font-semibold text-crema">{si + 1}</span>
                            </div>
                            {(s.text || s.copy_in) && <figcaption className="mt-1.5 text-xs text-carbon/70">{[s.text, s.copy_in].filter(Boolean).join(" — ")}</figcaption>}
                          </figure>
                        ))}
                      </div>
                    </div>
                  )}
                <div className={`grid gap-8 ${p.format === "carousel" && p.slides.length > 1 ? "" : "md:grid-cols-[300px_1fr]"}`}>
                  <div className={p.format === "carousel" && p.slides.length > 1 ? "hidden" : ""}>
                    <div className={`overflow-hidden rounded-xl bg-crema-deep ${p.format === "reel" || p.format === "story" ? "aspect-[9/16]" : "aspect-[4/5]"}`} style={!cover(p) && p.placeholder_color ? { background: p.placeholder_color } : undefined}>
                      {cover(p) ? <img src={cover(p)} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-xs text-carbon/40">Diseño en proceso</div>}
                    </div>

                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs text-carbon/45">#{p.number ?? i + 1} · {FORMATS[p.format]} · {PLATFORMS[p.platform] ?? p.platform}</span>
                      {sec.approval && <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${POST_STATUS[p.status].chip}`}>{POST_STATUS[p.status].label}</span>}
                    </div>
                    <h3 className="display mt-2 text-3xl text-navy">{p.title}</h3>
                    <p className="mt-1 text-sm text-carbon/55">{p.scheduled_date ? format(new Date(p.scheduled_date + "T12:00:00"), "EEEE d 'de' MMMM", { locale: es }) : "Sin fecha"}{p.scheduled_time ? ` · ${p.scheduled_time.slice(0, 5)} h` : ""}{p.pillar ? ` · ${p.pillar}` : ""}</p>
                    <dl className="mt-6 space-y-4 text-[15px] leading-relaxed">
                      {p.concept && <div><dt className="eyebrow mb-1">Concepto</dt><dd>{p.concept}</dd></div>}
                      {p.hook && <div><dt className="eyebrow mb-1">Hook</dt><dd className="font-medium">{p.hook}</dd></div>}
                      {p.copy_in && <div><dt className="eyebrow mb-1">Copy in</dt><dd className="whitespace-pre-line">{p.copy_in}</dd></div>}
                      {p.copy_out && <div><dt className="eyebrow mb-1">Copy out</dt><dd className="prose-eccola" dangerouslySetInnerHTML={{ __html: cleanHtml(p.copy_out) }} /></div>}
                      {p.cta && <div><dt className="eyebrow mb-1">CTA</dt><dd>{p.cta}</dd></div>}
                      {p.hashtags && <div><dt className="eyebrow mb-1">Hashtags</dt><dd className="text-navy/80">{p.hashtags}</dd></div>}
                      {p.format === "carousel" && p.slides.some((s) => s.text) && <div><dt className="eyebrow mb-1">Diapositivas</dt><dd><ol className="list-decimal pl-5">{p.slides.map((s) => <li key={s.id}>{s.text}</li>)}</ol></dd></div>}
                      {p.script && <div><dt className="eyebrow mb-1">Guion</dt><dd className="prose-eccola" dangerouslySetInnerHTML={{ __html: cleanHtml(p.script) }} /></div>}
                    </dl>
                    {sec.approval && (d.approvals[p.id]?.length ?? 0) > 0 && (
                      <p className="mt-5 rounded-lg bg-crema-deep px-3 py-2 text-xs text-carbon/60">
                        {d.approvals[p.id]![0]!.decision === "approved" ? "Aprobada" : "Cambios solicitados"} · v{d.approvals[p.id]![0]!.version} · {d.approvals[p.id]![0]!.profiles?.full_name ?? ""} · {format(new Date(d.approvals[p.id]![0]!.created_at), "d MMM yyyy", { locale: es })}
                      </p>
                    )}
                    {sec.comments && (d.comments[p.id]?.length ?? 0) > 0 && (
                      <ul className="mt-4 space-y-1 text-sm">{d.comments[p.id]!.map((c) => <li key={c.id}><b>{c.profiles?.full_name ?? c.profiles?.email}:</b> {c.body}</li>)}</ul>
                    )}
                  </div>
                </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>

      {showEccola && d.agency && (
        <footer className="bg-carbon px-8 py-14 text-crema md:px-16">
          <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-6">
            <div>
              {agencyLogo ? <img src={agencyLogo} alt="" className="h-8 w-auto" /> : <span className="display text-3xl lowercase">{d.agency.trade_name}<span className="text-rosa">.</span></span>}
              {d.agency.description && <p className="mt-3 max-w-md text-sm text-crema/60">{d.agency.description}</p>}
            </div>
            <div className="flex flex-wrap gap-4 text-sm text-crema/70">
              {normalizeUrl(d.agency.website) && <a href={normalizeUrl(d.agency.website)!} target="_blank" rel="noreferrer" className="hover:text-lima">{d.agency.website}</a>}
              {d.agency.email && <a href={`mailto:${d.agency.email}`} className="hover:text-lima">{d.agency.email}</a>}
              {socialUrl("instagram", d.agency.instagram) && <a href={socialUrl("instagram", d.agency.instagram)!} target="_blank" rel="noreferrer" className="hover:text-lima">Instagram</a>}
              {whatsappUrl(d.agency.whatsapp, d.agency.whatsapp_message) && <a href={whatsappUrl(d.agency.whatsapp, d.agency.whatsapp_message)!} target="_blank" rel="noreferrer" className="hover:text-lima">WhatsApp</a>}
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}

function MiniCalendar({ posts, month }: { posts: Post[]; month: Date }) {
  const days: Date[] = [];
  for (let x = startOfWeek(startOfMonth(month), { weekStartsOn: 1 }); x <= endOfWeek(endOfMonth(month), { weekStartsOn: 1 }); x = addDays(x, 1)) days.push(x);
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[680px] grid-cols-7 gap-px overflow-hidden rounded-xl border border-line bg-line">
        {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((n) => <div key={n} className="bg-crema-deep px-2 py-1.5 text-[10px] uppercase tracking-wider text-carbon/45">{n}</div>)}
        {days.map((x) => {
          const k = format(x, "yyyy-MM-dd");
          return (
            <div key={k} className={`min-h-[86px] p-1.5 ${isSameMonth(x, month) ? "bg-white" : "bg-crema"}`}>
              <span className={`text-[11px] ${isSameMonth(x, month) ? "text-carbon/60" : "text-carbon/25"}`}>{format(x, "d")}</span>
              {posts.filter((p) => p.scheduled_date === k).map((p) => <p key={p.id} className="mt-0.5 truncate rounded bg-crema px-1 py-0.5 text-[10px] text-navy">{FORMATS[p.format]} · {p.title}</p>)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
