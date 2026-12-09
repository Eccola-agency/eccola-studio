import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getSessionProfile, supabaseAdmin } from "@/lib/supabase/server";
import { exchangeCode } from "@/lib/google";

export async function GET(req: NextRequest) {
  const back = (s: string) => NextResponse.redirect(new URL(`/settings?google=${s}`, req.url));
  const me = await getSessionProfile();
  if (!me || me.role !== "admin") return back("forbidden");
  const store = await cookies();
  const state = store.get("g_state")?.value;
  store.delete("g_state");
  const q = req.nextUrl.searchParams;
  if (q.get("error")) return back("cancelled");
  if (!state || state !== q.get("state") || !q.get("code")) return back("error");
  try {
    const { refresh_token, email } = await exchangeCode(q.get("code")!);
    if (!refresh_token) return back("error");
    const { error } = await supabaseAdmin()!.from("google_integration").upsert({ id: 1, refresh_token, account_email: email, connected_by: me.id, connected_at: new Date().toISOString() });
    if (error) return back("error");
    return back("ok");
  } catch { return back("error"); }
}
