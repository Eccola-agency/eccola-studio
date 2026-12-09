import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { loadDeliverableData } from "@/lib/deliverables";
import { pdfResponse, renderDeliverablePdf } from "@/lib/pdf/render";
import type { Post } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
