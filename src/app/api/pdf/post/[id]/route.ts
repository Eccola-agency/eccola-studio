import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { loadDeliverableData } from "@/lib/deliverables";
import { pdfResponse, renderDeliverablePdf } from "@/lib/pdf/render";
import type { Post } from "@/lib/types";

export const runtime = "nodejs";

async function handler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { data: post } = await sb.from("posts").select("*").eq("id", id).single();
  if (!post) return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  const p = post as Post;
  const data = await loadDeliverableData(sb, {
    deliverable: { title: p.title, mode: "joint", sections: { cover: false, objectives: false, pillars: false, calendar: false, grid: false, posts: true, comments: true, approval: true } },
    clientId: p.client_id, monthId: p.month_id, onlyClientVisible: false, postIds: [p.id],
  });
  if (!data) return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
  return pdfResponse(await renderDeliverablePdf(data), `${data.client.trade_name} - ${p.title}`, req.nextUrl.searchParams.has("download"));
}

export async function GET(req: NextRequest, ctx: any) {
  try { return await handler(req, ctx); }
  catch (e) {
    console.error("PDF error", e);
    const msg = e instanceof Error ? `${e.name}: ${e.message}\n${(e.stack ?? "").split("\n").slice(1, 5).join("\n")}` : String(e);
    return NextResponse.json({ error: "No se pudo generar el PDF", detail: msg }, { status: 500 });
  }
}
