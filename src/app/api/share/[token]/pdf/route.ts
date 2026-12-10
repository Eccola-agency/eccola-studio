import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { loadDeliverableData } from "@/lib/deliverables";
import { pdfResponse, renderDeliverablePdf } from "@/lib/pdf/render";
import type { Deliverable } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

async function handler(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = supabaseAdmin();
  if (!admin) return NextResponse.json({ error: "Enlaces públicos no configurados (falta SUPABASE_SERVICE_ROLE_KEY)" }, { status: 503 });
  const { data } = await admin.from("deliverables").select("*").eq("share_token", token).eq("is_shared", true).maybeSingle();
  const d = data as Deliverable | null;
  if (!d || (d.expires_at && new Date(d.expires_at) < new Date())) return NextResponse.json({ error: "Enlace no válido o vencido" }, { status: 404 });
  const dd = await loadDeliverableData(admin, { deliverable: { title: d.title, mode: d.mode, sections: { ...d.sections, comments: false } }, clientId: d.client_id, monthId: d.month_id, onlyClientVisible: true });
  if (!dd) return NextResponse.json({ error: "No disponible" }, { status: 404 });
  return pdfResponse(await renderDeliverablePdf(dd), `${dd.client.trade_name} - ${d.title}`, req.nextUrl.searchParams.has("download"));
}

export async function GET(req: NextRequest, ctx: any) {
  try { return await handler(req, ctx); }
  catch (e) {
    console.error("PDF error", e);
    const msg = e instanceof Error ? `${e.name}: ${e.message}\n${(e.stack ?? "").split("\n").slice(1, 5).join("\n")}` : String(e);
    return NextResponse.json({ error: "No se pudo generar el PDF", detail: msg }, { status: 500 });
  }
}
