import { NextResponse } from "next/server";
import { getSessionProfile, supabaseAdmin } from "@/lib/supabase/server";

export async function POST() {
  const me = await getSessionProfile();
  if (!me || me.role !== "admin") return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
  await supabaseAdmin()?.from("google_integration").update({ refresh_token: null, account_email: null, connected_at: null }).eq("id", 1);
  return NextResponse.json({ ok: true });
}
