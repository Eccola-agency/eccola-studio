"use server";
import { getSessionProfile, supabaseAdmin } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/types";

type Result = { ok: true; message: string } | { ok: false; error: string };

/** Invita a un colaborador o a un usuario cliente. Requiere SUPABASE_SERVICE_ROLE_KEY. */
export async function inviteUser(input: { email: string; full_name?: string; role: AppRole; client_id?: string | null }): Promise<Result> {
  const me = await getSessionProfile();
  if (!me || me.role !== "admin") return { ok: false, error: "Solo administración puede invitar usuarios" };
  const admin = supabaseAdmin();
  if (!admin) return { ok: false, error: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor para enviar invitaciones" };
  const email = input.email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: "Correo no válido" };
  if (input.role === "client" && !input.client_id) return { ok: false, error: "Un usuario cliente debe estar ligado a una marca" };

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  let userId: string | null = null;
  let message = "Invitación enviada";
  const { data: existing } = await admin.from("profiles").select("id, role").eq("email", email).maybeSingle();
  if (existing) {
    userId = existing.id as string;
    message = "El usuario ya existía: se actualizó su acceso";
  } else {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${site}/auth/callback?next=/auth/update-password`,
      data: { full_name: input.full_name ?? "" },
    });
    if (error) return { ok: false, error: error.message };
    userId = data.user?.id ?? null;
  }
  if (!userId) return { ok: false, error: "No se pudo crear el usuario" };

  // Un staff existente no se degrada a cliente por invitarlo a un portal
  const keepRole = existing && existing.role !== "client" && input.role === "client";
  const { error: pe } = await admin.from("profiles").update({
    ...(keepRole ? {} : { role: input.role }), ...(input.full_name ? { full_name: input.full_name } : {}), is_active: true,
  }).eq("id", userId);
  if (pe) return { ok: false, error: pe.message };

  if (input.client_id) {
    const member_role = input.role === "client" && !keepRole ? "client" : "collaborator";
    const { error: me2 } = await admin.from("client_members").upsert({ client_id: input.client_id, user_id: userId, member_role }, { onConflict: "client_id,user_id" });
    if (me2) return { ok: false, error: me2.message };
  }
  return { ok: true, message };
}

/** Reenvía un enlace de acceso (magic link) */
export async function resendAccess(email: string): Promise<Result> {
  const me = await getSessionProfile();
  if (!me || me.role !== "admin") return { ok: false, error: "Sin permiso" };
  const admin = supabaseAdmin();
  if (!admin) return { ok: false, error: "Falta SUPABASE_SERVICE_ROLE_KEY" };
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error } = await admin.auth.admin.generateLink({ type: "magiclink", email, options: { redirectTo: `${site}/auth/callback` } });
  if (error) return { ok: false, error: error.message };
  return { ok: true, message: "Enlace generado. Supabase lo envía si el SMTP está configurado." };
}
