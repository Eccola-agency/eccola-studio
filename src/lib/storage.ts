"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "./supabase/client";
import { BUCKET } from "./constants";
import { safeFileName } from "./utils";

const TTL = 60 * 60 * 12; // 12 h
const LS_KEY = "eccola-signed-v1";
/** Las URLs firmadas se guardan en el navegador: la misma URL = la imagen sale de la caché, sin volver a descargarla */
const cache: Map<string, { url: string; exp: number }> = (() => {
  try {
    if (typeof window === "undefined") return new Map();
    const raw = JSON.parse(localStorage.getItem(LS_KEY) ?? "{}") as Record<string, { url: string; exp: number }>;
    const now = Date.now() / 1000;
    return new Map(Object.entries(raw).filter(([, v]) => v.exp > now + 300));
  } catch { return new Map(); }
})();
let saveTimer: ReturnType<typeof setTimeout> | null = null;
function persist() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try { localStorage.setItem(LS_KEY, JSON.stringify(Object.fromEntries([...cache.entries()].slice(-800)))); } catch { /* sin almacenamiento */ }
  }, 500);
}

export const MAX_UPLOAD_MB = 200;

/** Reduce fotos muy pesadas (p. ej. del celular) a 2400 px máx. Instagram publica a 1080 px. */
async function shrinkImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) || file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 4 * 1024 * 1024) return file;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const keepAlpha = file.type === "image/png";
    const blob: Blob | null = await new Promise((ok) => c.toBlob(ok, keepAlpha ? "image/png" : "image/jpeg", 0.9));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.(heic|heif|webp)$/i, ".jpg"), { type: blob.type });
  } catch { return file; }
}

export async function uploadFile(prefix: string, input: File): Promise<string> {
  // La biblioteca conserva el archivo original; diseños de publicaciones y marca se optimizan
  const file = /\/(posts|brand)\//.test(prefix + "/") ? await shrinkImage(input) : input;
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new Error(`El archivo supera ${MAX_UPLOAD_MB} MB`);
  const path = `${prefix.replace(/\/$/, "")}/${safeFileName(file.name)}`;
  const { error } = await supabaseBrowser().storage.from(BUCKET).upload(path, file, {
    cacheControl: "31536000", upsert: false, contentType: file.type || undefined,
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
  paths.forEach((p) => cache.delete(p)); persist();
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
    persist();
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
