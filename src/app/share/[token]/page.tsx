import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/server";
import { loadDeliverableData } from "@/lib/deliverables";
import { DeliverableWeb } from "@/components/deliverable/DeliverableWeb";
import type { Deliverable } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function Shared({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = supabaseAdmin();
  if (!admin) return <p className="p-16 text-center text-sm">Las presentaciones públicas requieren configurar SUPABASE_SERVICE_ROLE_KEY.</p>;
  const { data } = await admin.from("deliverables").select("*").eq("share_token", token).eq("is_shared", true).maybeSingle();
  const d = data as Deliverable | null;
  if (!d || (d.expires_at && new Date(d.expires_at) < new Date())) notFound();
  const dd = await loadDeliverableData(admin, { deliverable: { ...d, sections: { ...d.sections, comments: false } }, clientId: d.client_id, monthId: d.month_id, onlyClientVisible: true });
  if (!dd) notFound();
  return <DeliverableWeb d={dd} pdfHref={`/api/share/${token}/pdf?download`} />;
}
