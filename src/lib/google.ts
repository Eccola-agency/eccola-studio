import "server-only";
import { supabaseAdmin } from "./supabase/server";

const SCOPES = ["https://www.googleapis.com/auth/drive.file", "openid", "email"];

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
export function redirectUri() {
  return `${(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "")}/api/google/callback`;
}
export function authUrl(state: string) {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri(), response_type: "code",
    scope: SCOPES.join(" "), access_type: "offline", prompt: "consent", include_granted_scopes: "true", state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

export async function exchangeCode(code: string) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: redirectUri(), grant_type: "authorization_code" }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description ?? j.error ?? "No se pudo conectar con Google");
  let email: string | null = null;
  if (j.id_token) { try { email = JSON.parse(Buffer.from(j.id_token.split(".")[1], "base64url").toString()).email ?? null; } catch { /* */ } }
  return { refresh_token: j.refresh_token as string | undefined, email };
}

export async function getIntegration() {
  const admin = supabaseAdmin();
  if (!admin) return null;
  const { data } = await admin.from("google_integration").select("*").eq("id", 1).maybeSingle();
  return data as { refresh_token: string | null; account_email: string | null; folder_id: string | null } | null;
}

async function accessToken(refresh: string) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ refresh_token: refresh, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, grant_type: "refresh_token" }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error === "invalid_grant" ? "La conexión con Google expiró: vuelve a conectar Google Drive en Configuración" : j.error_description ?? "Error de Google");
  return j.access_token as string;
}

async function ensureFolder(token: string, current: string | null) {
  if (current) {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${current}?fields=id,trashed`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok && !(await r.json()).trashed) return current;
  }
  const r = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "ECCOLA STUDIO · Parrillas", mimeType: "application/vnd.google-apps.folder" }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message ?? "No se pudo crear la carpeta en Drive");
  await supabaseAdmin()!.from("google_integration").update({ folder_id: j.id }).eq("id", 1);
  return j.id as string;
}

/** Sube el .xlsx a Drive convirtiéndolo en Google Sheets y devuelve el enlace */
export async function uploadAsGoogleSheet(name: string, xlsx: Buffer) {
  const integ = await getIntegration();
  if (!integ?.refresh_token) throw new Error("Google Drive no está conectado. Conéctalo en Configuración.");
  const token = await accessToken(integ.refresh_token);
  const folder = await ensureFolder(token, integ.folder_id);
  const boundary = "eccola" + Date.now();
  const meta = JSON.stringify({ name, mimeType: "application/vnd.google-apps.spreadsheet", parents: [folder] });
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`),
    xlsx, Buffer.from(`\r\n--${boundary}--`),
  ]);
  const r = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink", {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": `multipart/related; boundary=${boundary}` }, body,
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message ?? "No se pudo crear la hoja en Google Drive");
  return (j.webViewLink as string) ?? `https://docs.google.com/spreadsheets/d/${j.id}/edit`;
}
