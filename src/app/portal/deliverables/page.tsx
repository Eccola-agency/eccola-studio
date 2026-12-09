"use client";
import { FileDown, Presentation } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { usePortal } from "@/components/portal/PortalShell";
import { Button, Empty, PageLoader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import type { Deliverable } from "@/lib/types";

export default function PortalDeliverables() {
  const { client } = usePortal();
  const { data, loading } = useData(async () => client ? must(await supabaseBrowser().from("deliverables").select("*").eq("client_id", client.id).order("created_at", { ascending: false })) as Deliverable[] : [], [client?.id]);
  return (
    <div className="animate-in">
      <h1 className="display mb-8 text-3xl text-navy">Entregables</h1>
      {loading ? <PageLoader /> : !data?.length ? <Empty title="Sin entregables todavía">Aquí encontrarás tus presentaciones mensuales.</Empty> : (
        <ul className="divide-y divide-line border-y border-line">
          {data.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 py-4">
              <div className="min-w-0 flex-1"><p className="font-medium">{d.title}</p><p className="text-xs text-carbon/45">{fmtDate(d.created_at)}</p></div>
              <a href={`/present/${d.id}`}><Button size="sm"><Presentation className="h-3.5 w-3.5" />Ver presentación</Button></a>
              <a href={`/api/pdf/deliverable/${d.id}`} target="_blank" rel="noreferrer"><Button size="sm" variant="primary"><FileDown className="h-3.5 w-3.5" />PDF</Button></a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
