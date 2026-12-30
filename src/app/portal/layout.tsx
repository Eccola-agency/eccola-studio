import { redirect } from "next/navigation";
import { getSessionProfile, isConfigured, supabaseServer } from "@/lib/supabase/server";
import { loadAgency } from "@/lib/supabase/session";
import { PortalShell } from "@/components/portal/PortalShell";
import { BUCKET } from "@/lib/constants";
import type { Client } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  if (!isConfigured()) redirect("/setup");
  const profile = await getSessionProfile();
  if (!profile) redirect("/login");
  const sb = await supabaseServer();
  const agencyP = loadAgency();
  // RLS: el usuario solo ve los clientes a los que pertenece (o todos si es staff, útil para previsualizar)
  const { data } = await sb.from("clients").select("id, trade_name, greeting_name, accent_color, client_brand(logo_path)").neq("status", "archived").order("trade_name");
  const clients = (data ?? []) as unknown as (Pick<Client, "id" | "trade_name" | "accent_color" | "greeting_name"> & { client_brand: { logo_path: string | null } | null })[];
  const paths = clients.map((c) => c.client_brand?.logo_path).filter(Boolean) as string[];
  const signed: Record<string, string> = {};
  if (paths.length) {
    const { data: s } = await sb.storage.from(BUCKET).createSignedUrls(paths, 60 * 60 * 12);
    s?.forEach((x: { path: string | null; signedUrl: string | null }) => { if (x.path && x.signedUrl) signed[x.path] = x.signedUrl; });
  }
  const { agency, agencyLogoUrl } = await agencyP;
  return (
    <PortalShell profile={profile} agency={agency} agencyLogoUrl={agencyLogoUrl}
      clients={clients.map((c) => ({ id: c.id, trade_name: c.trade_name, greeting_name: c.greeting_name, accent_color: c.accent_color, logoUrl: c.client_brand?.logo_path ? signed[c.client_brand.logo_path] ?? null : null }))}>
      {children}
    </PortalShell>
  );
}
