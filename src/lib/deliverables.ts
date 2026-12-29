import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { BUCKET } from "./constants";
import { chronoSort } from "./feed";
import type { AgencySettings, Approval, Client, ClientBrand, Comment, ContentMonth, Deliverable, DeliverableSections, Post } from "./types";

export type PdfImage = { data: Buffer; format: "jpg" | "png" };

export const CLIENT_VISIBLE = ["pending_client", "changes_requested", "approved", "scheduled", "published"];

export interface DeliverableData {
  deliverable: Pick<Deliverable, "title" | "mode" | "sections"> & { id?: string };
  agency: AgencySettings | null;
  client: Client;
  brand: ClientBrand | null;
  month: ContentMonth | null;
  posts: Post[];
  comments: Record<string, Comment[]>;
  approvals: Record<string, Approval[]>;
  urls: Record<string, string>; // ruta de Storage → URL firmada
}

export async function signAll(sb: SupabaseClient, paths: (string | null | undefined)[], ttl = 60 * 60 * 6) {
  const list = [...new Set(paths.filter(Boolean) as string[])];
  const out: Record<string, string> = {};
  for (let i = 0; i < list.length; i += 100) {
    const { data } = await sb.storage.from(BUCKET).createSignedUrls(list.slice(i, i + 100), ttl);
    data?.forEach((d) => { if (d.path && d.signedUrl) out[d.path] = d.signedUrl; });
  }
  return out;
}

export async function loadDeliverableData(sb: SupabaseClient, opts: {
  deliverable: DeliverableData["deliverable"]; clientId: string; monthId: string | null; onlyClientVisible: boolean; postIds?: string[];
}): Promise<DeliverableData | null> {
  const [client, brand, agency, month] = await Promise.all([
    sb.from("clients").select("*").eq("id", opts.clientId).single(),
    sb.from("client_brand").select("*").eq("client_id", opts.clientId).maybeSingle(),
    sb.from("agency_settings").select("*").eq("id", 1).maybeSingle(),
    opts.monthId ? sb.from("content_months").select("*").eq("id", opts.monthId).single() : Promise.resolve({ data: null }),
  ]);
  if (!client.data) return null;
  let q = sb.from("posts").select("*").eq("client_id", opts.clientId).neq("status", "archived");
  if (opts.postIds) q = q.in("id", opts.postIds);
  else if (opts.monthId) q = q.eq("month_id", opts.monthId);
  if (opts.onlyClientVisible) q = q.in("status", CLIENT_VISIBLE);
  const { data: posts } = await q.order("scheduled_date", { nullsFirst: false }).order("number", { nullsFirst: false });
  const list = chronoSort((posts ?? []) as Post[]);
  const ids = list.map((p) => p.id);
  const comments: Record<string, Comment[]> = {};
  const approvals: Record<string, Approval[]> = {};
  if (ids.length && opts.deliverable.sections.comments) {
    const { data } = await sb.from("comments").select("*, profiles:user_id(full_name,email,role)").in("post_id", ids).eq("is_internal", false).order("created_at");
    (data ?? []).forEach((c: Comment) => { (comments[c.post_id!] ??= []).push(c); });
  }
  if (ids.length && opts.deliverable.sections.approval) {
    const { data } = await sb.from("approvals").select("*, profiles:user_id(full_name,email)").in("post_id", ids).order("created_at", { ascending: false });
    (data ?? []).forEach((a: Approval) => { (approvals[a.post_id] ??= []).push(a); });
  }
  const b = brand.data as ClientBrand | null;
  const ag = agency.data as AgencySettings | null;
  const urls = await signAll(sb, [b?.logo_path, ag?.logo_path, ...list.flatMap((p) => [p.cover_path, ...p.slides.map((s) => s.image_path)])]);
  return { deliverable: opts.deliverable, agency: ag, client: client.data as Client, brand: b, month: month.data as ContentMonth | null, posts: list, comments, approvals, urls };
}

/** Descarga y normaliza imágenes para el PDF (react-pdf solo admite JPG/PNG) */
export async function imageBuffers(urls: Record<string, string>, paths: string[], max = 1400) {
  const out: Record<string, PdfImage> = {};
  await Promise.all([...new Set(paths)].map(async (p) => {
    const u = urls[p];
    if (!u || !/\.(png|jpe?g|webp|avif|gif|heic|tiff?)$/i.test(p)) return;
    try {
      const res = await fetch(u);
      if (!res.ok) return;
      const buf = Buffer.from(await res.arrayBuffer());
      const img = sharp(buf).rotate().resize({ width: max, height: max, fit: "inside", withoutEnlargement: true });
      const meta = await sharp(buf).metadata();
      out[p] = meta.hasAlpha
        ? { data: await img.png({ compressionLevel: 8 }).toBuffer(), format: "png" }
        : { data: await img.jpeg({ quality: 82 }).toBuffer(), format: "jpg" };
    } catch { /* imagen omitida: se muestra marcador */ }
  }));
  return out;
}

export function sectionsFrom(only: string | null, base: DeliverableSections): DeliverableSections {
  if (!only || only === "full") return base;
  const none: DeliverableSections = { cover: true, objectives: false, pillars: false, calendar: false, grid: false, posts: false, comments: false, approval: false };
  if (only === "calendar") return { ...none, calendar: true };
  if (only === "grid") return { ...none, grid: true };
  if (only === "copies") return { ...none, posts: true, approval: base.approval };
  return base;
}
