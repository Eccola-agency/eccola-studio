import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Profile } from "@/lib/types";

export function isConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            /* llamado desde un Server Component: el middleware refresca la sesión */
          }
        },
      },
    },
  );
}

/** Cliente con service role: SOLO en servidor. Devuelve null si no está configurado. */
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || !process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getSessionProfile(): Promise<Profile | null> {
  if (!isConfigured()) return null;
  const sb = await supabaseServer();
  const { data: claims } = await sb.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return null;
  const { data } = await sb.from("profiles").select("*").eq("id", uid).single();
  return (data as Profile) ?? null;
}

export async function requireStaff(): Promise<Profile> {
  if (!isConfigured()) redirect("/setup");
  const p = await getSessionProfile();
  if (!p) redirect("/login");
  if (!p.is_active) redirect("/login?error=inactive");
  if (p.role === "client") redirect("/portal");
  return p;
}

export async function requireAdmin(): Promise<Profile> {
  const p = await requireStaff();
  if (p.role !== "admin") redirect("/");
  return p;
}
