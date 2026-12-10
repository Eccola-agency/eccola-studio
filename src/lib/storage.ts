"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "./supabase/client";
import { BUCKET } from "./constants";
import { safeFileName } from "./utils";

const cache = new Map<string, { url: string; exp: number }>();
const TTL = 60 * 60; // 1 h

export const MAX_UPLOAD_MB = 200;

export async function uploadFile(prefix: string, file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new Error(`El archivo supera ${MAX_UPLOAD_MB} MB`);
  const path = `${prefix.replace(/\/$/, "")}/${safeFileName(file.name)}`;
  const { error } = await supabaseBrowser().storage.from(BUCKET).upload(path, file, {
    cacheControl: "3600", upsert: false, contentType: file.type || undefined,
  });
  if (error) {
    const big = /exceed|too large|maximum allowed size|413/i.test(error.message);
    throw new Error(big
      ? `"${file.name}" pesa ${(file.size / 1024 / 1024).toFixed(0)} MB y supera el límite de tu plan de Supabase (50 MB por archivo en el plan gratis). Comprime el video o sube de plan.`
      : `No se pudo subir "${file.name}": ${error.message}`);
  }
  return path;
}

export async function removeFiles(paths: string[]) {
  if (!paths.length) return;
  const { error } = await supabaseBrowser().storage.from(BUCKET).remove(paths);
  if (error) throw error;
  paths.forEach((p) => cache.delete(p));
}

export async function signUrls(paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const now = Date.now() / 1000;
  const out: Record<string, string> = {};
  const need: string[] = [];
  for (const p of new Set(paths.filter(Boolean) as string[])) {
    const c = cache.get(p);
    if (c && c.exp > now + 60) out[p] = c.url; else need.push(p);
  }
  if (need.length) {
    const { data } = await supabaseBrowser().storage.from(BUCKET).createSignedUrls(need, TTL);
    data?.forEach((d: { path: string | null; signedUrl: string | null }) => {
      if (d.path && d.signedUrl) { out[d.path] = d.signedUrl; cache.set(d.path, { url: d.signedUrl, exp: now + TTL }); }
    });
  }
  return out;
}

export async function downloadUrl(path: string, filename?: string) {
  const { data, error } = await supabaseBrowser().storage.from(BUCKET).createSignedUrl(path, 300, { download: filename ?? true });
  if (error) throw error;
  return data.signedUrl;
}

/** Firma un conjunto de rutas y las mantiene actualizadas */
export function useSignedUrls(paths: (string | null | undefined)[]) {
  const key = paths.filter(Boolean).sort().join("|");
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    if (!key) { setUrls({}); return; }
    signUrls(key.split("|")).then((u) => alive && setUrls(u)).catch(() => {});
    return () => { alive = false; };
  }, [key]);
  return urls;
}

export function useSignedUrl(path: string | null | undefined) {
  const urls = useSignedUrls([path]);
  return path ? urls[path] : undefined;
}

export const isImage = (mimeOrPath?: string | null) => !!mimeOrPath && /(image\/|\.(png|jpe?g|webp|gif|avif|svg)$)/i.test(mimeOrPath);
export const isVideo = (mimeOrPath?: string | null) => !!mimeOrPath && /(video\/|\.(mp4|mov|webm|m4v)$)/i.test(mimeOrPath);
