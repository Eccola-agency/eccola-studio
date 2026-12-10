import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { loadDeliverableData, sectionsFrom } from "@/lib/deliverables";
import { pdfResponse, renderDeliverablePdf } from "@/lib/pdf/render";
import type { Deliverable, Profile } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

async function handler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { data: del } = await sb.from("deliverables").select("*").eq("id", id).single();
  if (!del) return NextResponse.json({ error: "Entregable no encontrado" }, { status: 404 });
  const d = del as Deliverable;
  const { data: prof } = await sb.from("profiles").select("role").eq("id", user.id).single();
  const isClient = (prof as Pick<Profile, "role"> | null)?.role === "client";
  const only = req.nextUrl.searchParams.get("only");
  const data = await loadDeliverableData(sb, {
    deliverable: { id: d.id, title: d.title, mode: d.mode, sections: sectionsFrom(only, d.sections) },
    clientId: d.client_id, monthId: d.month_id, onlyClientVisible: isClient,
  });
  if (!data) return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
  const buf = await renderDeliverablePdf(data);
  return pdfResponse(buf, `${data.client.trade_name} - ${d.title}${only && only !== "full" ? ` (${only})` : ""}`, req.nextUrl.searchParams.has("download"));
}

export async function GET(req: NextRequest, ctx: any) {
  try { return await handler(req, ctx); }
  catch (e) {
    console.error("PDF error", e);
    const msg = e instanceof Error ? `${e.name}: ${e.message}\n${(e.stack ?? "").split("\n").slice(1, 5).join("\n")}` : String(e);
    return NextResponse.json({ error: "No se pudo generar el PDF", detail: msg }, { status: 500 });
  }
}
