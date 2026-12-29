import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { signAll } from "@/lib/deliverables";
import { buildParrillaSheet } from "@/lib/sheet";
import { MONTHS } from "@/lib/constants";
import { uploadAsGoogleSheet } from "@/lib/google";
import { chronoSort } from "@/lib/feed";
import type { Client, ContentMonth, Post, Profile } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Descarga la parrilla en el formato de Google Sheets de ECCOLA (.xlsx).
 *  ?month=<id>                          → parrilla con contenido
 *  ?blank=1&year=2027&m=1&rows=12[&client=<id>] → plantilla en blanco */
export async function GET(req: NextRequest) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { data: prof } = await sb.from("profiles").select("role").eq("id", user.id).single();
  if (!prof || (prof as Pick<Profile, "role">).role === "client") return NextResponse.json({ error: "Sin permiso" }, { status: 403 });

  const q = req.nextUrl.searchParams;
  let year: number, month: number, posts: Post[] = [], name = "PARRILLA ECCOLA";
  let images: Record<string, string> = {};

  if (q.get("month")) {
    const { data: m } = await sb.from("content_months").select("*, clients(trade_name)").eq("id", q.get("month")!).single();
    if (!m) return NextResponse.json({ error: "Parrilla no encontrada" }, { status: 404 });
    const cm = m as ContentMonth & { clients: Pick<Client, "trade_name"> };
    year = cm.year; month = cm.month;
    const { data: p } = await sb.from("posts").select("*").eq("month_id", cm.id).neq("status", "archived")
      .order("number", { nullsFirst: false }).order("scheduled_date", { nullsFirst: false });
    posts = chronoSort((p ?? []) as Post[]);
    images = await signAll(sb, posts.map((x) => x.cover_path ?? x.slides.find((s) => s.image_path)?.image_path));
    name = `PARRILLA ${cm.clients.trade_name.toUpperCase()} - ${MONTHS[month - 1]} ${year}`;
  } else {
    const now = new Date();
    year = Number(q.get("year")) || now.getFullYear();
    month = Math.min(12, Math.max(1, Number(q.get("m")) || now.getMonth() + 1));
    if (q.get("client")) {
      const { data: c } = await sb.from("clients").select("trade_name").eq("id", q.get("client")!).single();
      if (c) name = `PARRILLA ${(c as Pick<Client, "trade_name">).trade_name.toUpperCase()} - ${MONTHS[month - 1]} ${year}`;
    } else name = `PARRILLA ECCOLA - ${MONTHS[month - 1]} ${year}`;
  }

  const buf = await buildParrillaSheet({ title: name, year, month, posts, images, blankRows: Math.min(60, Math.max(1, Number(q.get("rows")) || 12)) });
  if (q.get("drive")) {
    try { return NextResponse.json({ url: await uploadAsGoogleSheet(name, buf) }); }
    catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Error con Google Drive" }, { status: 400 }); }
  }
  const safe = name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9 _.-]+/g, "").trim();
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safe}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
