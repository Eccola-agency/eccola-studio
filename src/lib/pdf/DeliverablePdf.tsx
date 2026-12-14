import { Document, Image, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { addDays, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { FORMATS, MONTHS, PLATFORMS, POST_STATUS } from "../constants";
import { stripHtml, normalizeUrl, socialUrl } from "../utils";
import type { DeliverableData, PdfImage } from "../deliverables";
import type { Post } from "../types";

const C = { rosa: "#EB3772", lima: "#C8D25E", carbon: "#252727", navy: "#152C44", crema: "#FAF5EF", line: "#E7DFD3", muted: "#7A7C7C" };

const s = StyleSheet.create({
  page: { backgroundColor: C.crema, color: C.carbon, fontFamily: "Helvetica", fontSize: 9.5, paddingTop: 46, paddingBottom: 56, paddingHorizontal: 46, lineHeight: 1.45 },
  eyebrow: { fontSize: 7, letterSpacing: 1.6, textTransform: "uppercase", color: C.muted, marginBottom: 6 },
  h1: { fontFamily: "Times-Roman", fontSize: 30, color: C.navy, lineHeight: 1.08 },
  h2: { fontFamily: "Times-Roman", fontSize: 20, color: C.navy, marginBottom: 14 },
  h3: { fontFamily: "Times-Roman", fontSize: 14, color: C.navy },
  label: { fontSize: 6.8, letterSpacing: 1.2, textTransform: "uppercase", color: C.muted, marginBottom: 2 },
  body: { fontSize: 9.5, color: C.carbon },
  footer: { position: "absolute", bottom: 24, left: 46, right: 46, flexDirection: "row", justifyContent: "space-between", fontSize: 7, color: C.muted, borderTopWidth: 0.5, borderTopColor: C.line, paddingTop: 8 },
  chip: { fontSize: 7, paddingVertical: 2, paddingHorizontal: 6, borderRadius: 8, alignSelf: "flex-start" },
});

function chipColors(status: Post["status"]) {
  switch (status) {
    case "approved": return { backgroundColor: C.lima, color: C.carbon };
    case "pending_client": return { backgroundColor: "#FBE1EA", color: C.rosa };
    case "changes_requested": return { backgroundColor: C.rosa, color: "#fff" };
    case "scheduled": return { backgroundColor: C.navy, color: C.crema };
    case "published": return { backgroundColor: C.carbon, color: C.crema };
    default: return { backgroundColor: "#ECE6DC", color: C.carbon };
  }
}

function Footer({ d }: { d: DeliverableData }) {
  const left = d.deliverable.mode === "client" ? d.client.trade_name : [d.agency?.trade_name ?? "ECCOLA", d.agency?.website].filter(Boolean).join(" · ");
  return (
    <View style={s.footer} fixed>
      <Text>{left}{d.agency?.pdf_footer && d.deliverable.mode !== "client" ? ` — ${d.agency.pdf_footer}` : ""}</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}

function Img({ d, imgs, path, style }: { d: DeliverableData; imgs: Record<string, PdfImage>; path: string | null | undefined; style: Record<string, unknown> }) {
  if (path && imgs[path]) return <Image src={imgs[path]} style={{ objectFit: "cover", ...style }} />;
  return (
    <View style={{ backgroundColor: "#EFE7DB", alignItems: "center", justifyContent: "center", ...style }}>
      <Text style={{ fontSize: 7, color: C.muted, textAlign: "center", padding: 4 }}>{path ? (d.urls[path] ? "Archivo de video o formato no imprimible" : "Imagen no disponible") : "Pendiente de diseño"}</Text>
    </View>
  );
}

function Field({ label, children, wrap = true }: { label: string; children?: string | null; wrap?: boolean }) {
  if (!children) return null;
  return (
    <View style={{ marginBottom: 9 }} wrap={wrap}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.body}>{children}</Text>
    </View>
  );
}

export function DeliverablePdf({ d, imgs }: { d: DeliverableData; imgs: Record<string, PdfImage> }) {
  const sec = d.deliverable.sections;
  const showEccola = d.deliverable.mode !== "client";
  const showClient = d.deliverable.mode !== "eccola";
  const mlabel = d.month ? `${MONTHS[d.month.month - 1]} ${d.month.year}` : "";
  const accent = d.brand?.colors?.[0]?.hex && showClient && d.deliverable.mode === "client" ? d.brand.colors[0].hex : C.rosa;
  const monthDate = d.month ? new Date(d.month.year, d.month.month - 1, 1) : d.posts[0]?.scheduled_date ? new Date(d.posts[0].scheduled_date + "T12:00:00") : new Date();
  const grid = [...d.posts].filter((p) => p.platform === "instagram" && ["post", "carousel", "reel"].includes(p.format)).sort((a, b) => b.grid_position - a.grid_position);

  return (
    <Document title={d.deliverable.title} author={d.agency?.trade_name ?? "ECCOLA"} creator="ECCOLA STUDIO">
      {sec.cover && (
        <Page size="A4" orientation="landscape" style={{ ...s.page, backgroundColor: C.navy, color: C.crema, justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            {showEccola ? (d.agency?.logo_path && imgs[d.agency.logo_path] ? <Image src={imgs[d.agency.logo_path]} style={{ height: 26, objectFit: "contain" }} /> : <Text style={{ fontFamily: "Times-Roman", fontSize: 22, color: C.crema }}>{(d.agency?.trade_name ?? "eccola").toLowerCase()}<Text style={{ color: C.rosa }}>.</Text></Text>) : <Text> </Text>}
            {showClient && d.brand?.logo_path && imgs[d.brand.logo_path] && <View style={{ backgroundColor: "#fff", padding: 8, borderRadius: 6 }}><Image src={imgs[d.brand.logo_path]} style={{ height: 40, maxWidth: 140, objectFit: "contain" }} /></View>}
          </View>
          <View>
            <Text style={{ ...s.eyebrow, color: C.lima }}>{d.client.trade_name}{mlabel ? ` · ${mlabel}` : ""}</Text>
            <Text style={{ fontFamily: "Times-Roman", fontSize: 46, lineHeight: 1.02, color: C.crema }}>{d.deliverable.title}</Text>
            {d.month?.title && <Text style={{ marginTop: 14, fontSize: 12, color: "#C9D1DA" }}>{d.month.title}</Text>}
            <View style={{ flexDirection: "row", marginTop: 26 }}>
              {[accent, C.lima, C.crema].map((c) => <View key={c} style={{ width: 34, height: 4, borderRadius: 2, backgroundColor: c, marginRight: 6 }} />)}
            </View>
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: "#AFBAC6" }}>
            <Text>{d.posts.length} publicaciones</Text>
            {showEccola && <Text>{[d.agency?.website, d.agency?.email, d.agency?.instagram].filter(Boolean).join("  ·  ")}</Text>}
          </View>
        </Page>
      )}

      {(sec.objectives || sec.pillars) && (d.month?.objectives || (d.month?.pillars?.length ?? 0) > 0) && (
        <Page size="A4" orientation="landscape" style={s.page}>
          <Text style={s.eyebrow}>Estrategia del mes</Text>
          <View style={{ flexDirection: "row" }}>
            {sec.objectives && d.month?.objectives && (
              <View style={{ flex: 1, paddingRight: 30 }}>
                <Text style={s.h2}>Objetivos</Text>
                <Text style={{ fontSize: 11, lineHeight: 1.6 }}>{d.month.objectives}</Text>
              </View>
            )}
            {sec.pillars && (d.month?.pillars?.length ?? 0) > 0 && (
              <View style={{ flex: 1 }}>
                <Text style={s.h2}>Pilares de comunicación</Text>
                {d.month!.pillars.map((p) => (
                  <View key={p.name} wrap={false} style={{ flexDirection: "row", borderTopWidth: 0.5, borderTopColor: C.line, paddingVertical: 10 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: p.color ?? accent, marginTop: 3, marginRight: 10 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.h3}>{p.name}</Text>
                      {p.description && <Text style={{ color: C.muted, marginTop: 2 }}>{p.description}</Text>}
                    </View>
                    <Text style={{ color: C.muted }}>{d.posts.filter((x) => x.pillar === p.name).length} piezas</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
          <Footer d={d} />
        </Page>
      )}

      {sec.calendar && (
        <Page size="A4" orientation="landscape" style={s.page}>
          <Text style={s.eyebrow}>Calendario</Text>
          <Text style={s.h2}>{mlabel || "Calendario"}</Text>
          <CalendarGrid posts={d.posts} month={monthDate} />
          <Footer d={d} />
        </Page>
      )}

      {sec.grid && chunk(grid, 12).map((page, pi) => (
        <Page key={`grid-${pi}`} size="A4" orientation="landscape" style={s.page}>
          <View style={{ flexDirection: "row" }}>
            <View style={{ width: 280, flexDirection: "row", flexWrap: "wrap" }}>
              {page.map((p) => (
                <View key={p.id} style={{ width: 90, height: 112, margin: 1.5 }}>
                  <Img d={d} imgs={imgs} path={coverOf(p)} style={{ width: 90, height: 112 }} />
                </View>
              ))}
            </View>
            <View style={{ flex: 1, paddingLeft: 40 }}>
              <Text style={s.eyebrow}>Instagram</Text>
              <Text style={s.h2}>Vista del feed{pi > 0 ? " (continuación)" : ""}</Text>
              <Text style={{ color: C.muted, maxWidth: 300 }}>Orden en que se verán las publicaciones en el perfil, de la más reciente (arriba a la izquierda) a la más antigua.</Text>
              <View style={{ marginTop: 18 }}>
                {page.map((p, i) => (
                  <Text key={p.id} style={{ fontSize: 8.5, marginBottom: 3 }}>
                    <Text style={{ fontFamily: "Helvetica-Bold", color: C.navy }}>{pi * 12 + i + 1}. </Text>{p.title} · {FORMATS[p.format]}{p.scheduled_date ? ` · ${format(new Date(p.scheduled_date + "T12:00:00"), "d MMM", { locale: es })}` : ""}
                  </Text>
                ))}
              </View>
            </View>
          </View>
          <Footer d={d} />
        </Page>
      ))}

      {sec.posts && d.posts.map((p, idx) => {
        const isCarousel = p.format === "carousel" && p.slides.length > 0;
        const vertical = p.format === "reel" || p.format === "story" || p.format === "video";
        const perRow = isCarousel ? Math.min(5, Math.max(p.slides.length, 3)) : 0;
        const tileW = isCarousel ? Math.floor((750 - (perRow - 1) * 10) / perRow) : 0;
        return (
          <Page key={p.id} size="A4" orientation="landscape" style={s.page}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
              <View style={{ flex: 1, paddingRight: 16 }}>
                <Text style={s.eyebrow}>Publicación {p.number ?? idx + 1} · {FORMATS[p.format]}{isCarousel ? ` de ${p.slides.length} imágenes` : ""} · {PLATFORMS[p.platform] ?? p.platform}</Text>
                <Text style={{ ...s.h1, fontSize: 22 }}>{p.title}</Text>
                <Text style={{ marginTop: 4, color: C.muted }}>
                  {p.scheduled_date ? format(new Date(p.scheduled_date + "T12:00:00"), "EEEE d 'de' MMMM", { locale: es }) : "Sin fecha"}{p.scheduled_time ? ` · ${p.scheduled_time.slice(0, 5)} h` : ""}{p.pillar ? ` · ${p.pillar}` : ""}
                </Text>
              </View>
              {sec.approval && <Text style={{ ...s.chip, ...chipColors(p.status) }}>{POST_STATUS[p.status].label}</Text>}
            </View>

            {isCarousel ? (
              <>
                {chunk(p.slides, perRow).map((row, ri) => (
                  <View key={ri} wrap={false} style={{ flexDirection: "row", marginBottom: 12 }}>
                    {row.map((sl, i) => (
                      <View key={sl.id} style={{ width: tileW, marginRight: i < row.length - 1 ? 10 : 0 }}>
                        <View style={{ position: "relative" }}>
                          <Img d={d} imgs={imgs} path={sl.image_path} style={{ width: tileW, height: Math.round(tileW * 1.25), objectFit: "contain", backgroundColor: "#EFE7DB", borderRadius: 3, borderWidth: 0.5, borderColor: C.line }} />
                          <View style={{ position: "absolute", top: 5, left: 5, width: 15, height: 15, backgroundColor: C.navy, borderRadius: 7.5 }}>
                            <Text style={{ position: "absolute", top: 4, left: 0, width: 15, color: C.crema, fontSize: 7, lineHeight: 1, fontFamily: "Helvetica-Bold", textAlign: "center" }}>{ri * perRow + i + 1}</Text>
                          </View>
                        </View>
                        {(sl.text || sl.copy_in) ? <Text style={{ fontSize: 7.5, marginTop: 4, color: C.carbon }}>{[sl.text, sl.copy_in].filter(Boolean).join(" — ")}</Text> : null}
                      </View>
                    ))}
                  </View>
                ))}
                <View style={{ flexDirection: "row", marginTop: 4 }}>
                  <View style={{ flex: 1, paddingRight: 24 }}>
                    <Field label="Concepto">{p.concept}</Field>
                    <Field label="Hook">{p.hook}</Field>
                    <Field label="Copy in">{p.copy_in}</Field>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="Copy out">{stripHtml(p.copy_out)}</Field>
                    <Field label="CTA">{p.cta}</Field>
                    <Field label="Hashtags">{p.hashtags}</Field>
                  </View>
                </View>
              </>
            ) : (
              <View style={{ flexDirection: "row" }}>
                <View style={{ width: vertical ? 220 : 280, marginRight: 26 }}>
                  <Img d={d} imgs={imgs} path={p.cover_path} style={{ width: vertical ? 220 : 280, height: vertical ? 391 : 350, borderRadius: 4 }} />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Concepto">{p.concept}</Field>
                  <Field label="Hook">{p.hook}</Field>
                  <Field label="Copy in">{p.copy_in}</Field>
                  <Field label="Copy out">{stripHtml(p.copy_out)}</Field>
                  <Field label="CTA">{p.cta}</Field>
                  <Field label="Hashtags">{p.hashtags}</Field>
                  {(p.script || p.scenes.length > 0) && (
                    <View style={{ marginTop: 6 }}>
                      <Field label="Guion">{stripHtml(p.script)}</Field>
                      {p.scenes.length > 0 && (
                        <View>
                          <Text style={s.label}>Escenas</Text>
                          {p.scenes.map((x, i) => (
                            <View key={x.id} style={{ flexDirection: "row", borderTopWidth: 0.5, borderTopColor: C.line, paddingVertical: 4 }} wrap={false}>
                              <Text style={{ width: 22, fontFamily: "Helvetica-Bold", color: C.navy }}>E{i + 1}</Text>
                              <View style={{ flex: 1 }}>
                                <Text>{x.description}</Text>
                                {x.on_screen_text && <Text style={{ color: C.muted }}>Texto: {x.on_screen_text}</Text>}
                                {x.voice && <Text style={{ color: C.muted }}>Voz: {x.voice}</Text>}
                              </View>
                            </View>
                          ))}
                        </View>
                      )}
                      <Field label="Música de referencia">{p.music_reference}</Field>
                    </View>
                  )}
                </View>
              </View>
            )}

            {sec.approval && (d.approvals[p.id]?.length ?? 0) > 0 && (
              <View style={{ marginTop: 10, padding: 8, backgroundColor: "#F2EBE1", borderRadius: 4 }} wrap={false}>
                {d.approvals[p.id]!.slice(0, 3).map((a) => (
                  <Text key={a.id} style={{ fontSize: 8 }}>
                    {a.decision === "approved" ? "Aprobada" : "Cambios solicitados"} · v{a.version} · {a.profiles?.full_name ?? a.profiles?.email} · {format(new Date(a.created_at), "d MMM yyyy HH:mm", { locale: es })}{a.comment ? ` — “${a.comment}”` : ""}
                  </Text>
                ))}
              </View>
            )}
            {sec.comments && (d.comments[p.id]?.length ?? 0) > 0 && (
              <View style={{ marginTop: 10 }}>
                <Text style={s.label}>Comentarios</Text>
                {d.comments[p.id]!.map((c) => <Text key={c.id} style={{ fontSize: 8.5, marginBottom: 3 }}><Text style={{ fontFamily: "Helvetica-Bold" }}>{c.profiles?.full_name ?? c.profiles?.email}: </Text>{c.body}</Text>)}
              </View>
            )}
            <Footer d={d} />
          </Page>
        );
      })}

      {showEccola && d.agency && (d.agency.website || d.agency.email || d.agency.instagram || d.agency.whatsapp) && sec.cover && (
        <Page size="A4" orientation="landscape" style={{ ...s.page, justifyContent: "center" }}>
          <Text style={s.eyebrow}>Contacto</Text>
          <Text style={{ ...s.h1, marginBottom: 20 }}>{d.agency.trade_name}<Text style={{ color: C.rosa }}>.</Text></Text>
          {d.agency.description && <Text style={{ fontSize: 11, maxWidth: 360, marginBottom: 20 }}>{d.agency.description}</Text>}
          {[
            ["Sitio web", d.agency.website, normalizeUrl(d.agency.website)],
            ["Correo", d.agency.email, d.agency.email ? `mailto:${d.agency.email}` : null],
            ["Teléfono", d.agency.phone, null],
            ["Instagram", d.agency.instagram, socialUrl("instagram", d.agency.instagram)],
            ["WhatsApp", d.agency.whatsapp, d.agency.whatsapp ? `https://wa.me/${d.agency.whatsapp.replace(/\D/g, "")}` : null],
            ["Portafolio", d.agency.portfolio_url, normalizeUrl(d.agency.portfolio_url)],
          ].filter(([, v]) => v).map(([l, v, href]) => (
            <View key={l} style={{ flexDirection: "row", marginBottom: 6 }}>
              <Text style={{ width: 90, color: C.muted }}>{l}</Text>
              {href ? <Link src={href} style={{ color: C.navy, textDecoration: "none" }}>{v}</Link> : <Text>{v}</Text>}
            </View>
          ))}
        </Page>
      )}
    </Document>
  );
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}
function coverOf(p: Post) { return p.cover_path ?? p.slides.find((x) => x.image_path)?.image_path; }

function CalendarGrid({ posts, month }: { posts: Post[]; month: Date }) {
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const days: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const weeks = days.length / 7;
  const cellH = Math.min(78, Math.floor(400 / weeks));
  return (
    <View>
      <View style={{ flexDirection: "row" }}>
        {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => <Text key={d} style={{ flex: 1, fontSize: 7, color: C.muted, textTransform: "uppercase", letterSpacing: 1, paddingBottom: 4 }}>{d}</Text>)}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: C.line }}>
        {days.map((d) => {
          const key = format(d, "yyyy-MM-dd");
          const items = posts.filter((p) => p.scheduled_date === key);
          return (
            <View key={key} style={{ width: "14.2857%", height: cellH, borderRightWidth: 0.5, borderBottomWidth: 0.5, borderColor: C.line, padding: 3, backgroundColor: isSameMonth(d, month) ? "#FFFFFF" : C.crema }}>
              <Text style={{ fontSize: 7, color: isSameMonth(d, month) ? C.carbon : "#BBB" }}>{format(d, "d")}</Text>
              {items.slice(0, 3).map((p) => (
                <Text key={p.id} style={{ fontSize: 6.3, marginTop: 1.5, color: C.navy }}>
                  {FORMATS[p.format].slice(0, 4)} · {p.title.length > 26 ? p.title.slice(0, 25) + "…" : p.title}
                </Text>
              ))}
              {items.length > 3 && <Text style={{ fontSize: 6, color: C.muted }}>+{items.length - 3}</Text>}
            </View>
          );
        })}
      </View>
    </View>
  );
}
