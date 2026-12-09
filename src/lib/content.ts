"use client";
import { supabaseBrowser } from "./supabase/client";
import { must } from "./hooks";
import type { ContentMonth, Post, PostFormat } from "./types";

export async function ensureMonth(clientId: string, year: number, month: number): Promise<ContentMonth> {
  const sb = supabaseBrowser();
  const { data } = await sb.from("content_months").select("*").eq("client_id", clientId).eq("year", year).eq("month", month).maybeSingle();
  if (data) return data as ContentMonth;
  return must(await sb.from("content_months").insert({ client_id: clientId, year, month }).select("*").single()) as ContentMonth;
}

export async function createPost(input: { client_id: string; title?: string; scheduled_date?: string | null; format?: PostFormat; platform?: string; month_id?: string | null; project_id?: string | null }): Promise<Post> {
  const sb = supabaseBrowser();
  let monthId = input.scheduled_date ? null : input.month_id ?? null;
  if (!monthId && input.scheduled_date) {
    const [y, m] = input.scheduled_date.split("-").map(Number);
    monthId = (await ensureMonth(input.client_id, y!, m!)).id;
  }
  let number: number | null = null;
  let grid = 1;
  if (monthId) {
    const { data } = await sb.from("posts").select("number").eq("month_id", monthId).order("number", { ascending: false, nullsFirst: false }).limit(1);
    number = ((data?.[0] as { number: number | null } | undefined)?.number ?? 0) + 1;
  }
  const { data: top } = await sb.from("posts").select("grid_position").eq("client_id", input.client_id).order("grid_position", { ascending: false }).limit(1);
  grid = ((top?.[0] as { grid_position: number } | undefined)?.grid_position ?? 0) + 1;
  return must(await sb.from("posts").insert({
    client_id: input.client_id, month_id: monthId, project_id: input.project_id ?? null,
    title: input.title?.trim() || (number ? `Publicación ${number}` : "Nueva publicación"),
    scheduled_date: input.scheduled_date ?? null, format: input.format ?? "post",
    platform: input.platform ?? "instagram", number, grid_position: grid,
  }).select("*").single()) as Post;
}

export async function updatePost(id: string, patch: Partial<Post>) {
  const { clients: _c, ...clean } = patch as Partial<Post> & { clients?: unknown };
  void _c;
  return must(await supabaseBrowser().from("posts").update(clean).eq("id", id).select("*").single()) as Post;
}

export async function reviewPost(id: string, decision: "approved" | "changes_requested", comment?: string) {
  return must(await supabaseBrowser().rpc("review_post", { p_post: id, p_decision: decision, p_comment: comment ?? null })) as Post;
}

/** Copia caption al portapapeles en texto plano */
export async function copyText(text: string) {
  await navigator.clipboard.writeText(text);
}
